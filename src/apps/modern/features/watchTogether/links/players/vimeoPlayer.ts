import type { Address } from '../address';
import { getProblem, LinkError, type LinkProblem } from '../types';
import { loadScript } from './loadScript';
import type { LinkPlayer, PlayerEvents, PlayerState, SpeedSteps } from './types';

/** The part of Vimeo's player we use, see https://developer.vimeo.com/player/sdk/reference */
interface Player {
    ready: () => Promise<void>
    play: () => Promise<void>
    pause: () => Promise<void>
    setCurrentTime: (seconds: number) => Promise<number>
    getDuration: () => Promise<number>
    getVideoTitle: () => Promise<string>
    setPlaybackRate: (rate: number) => Promise<number>
    setVolume: (volume: number) => Promise<number>
    setMuted: (isMuted: boolean) => Promise<boolean>
    on: (event: string, callback: (data: { seconds: number, percent: number }) => void) => void
    destroy: () => Promise<void>
}

const HOST = 'https://player.vimeo.com';
const LOAD_TIMEOUT = 20000;
/** A private video refuses to play in less than a second. */
const PLAY_TIMEOUT = 4000;
/** Milliseconds in which a jump is our own. */
const OWN_SEEK = 3000;

const readProblem = (err: Error): LinkProblem => {
    if (err.name === 'PasswordError') return 'Private';
    if (err.name === 'PrivacyError') return 'NoEmbedding';
    return err.name === 'NotFoundError' ? 'NotFound' : 'Unknown';
};

const ignore = () => { /* the next state change tells how it went */ };

export class VimeoPlayer implements LinkPlayer {
    speedSteps: SpeedSteps = 'none';
    readonly hasAds = false;
    readonly isEmbedded = true;
    private readonly frame = document.createElement('iframe');
    private player?: Player;
    private state: PlayerState = 'idle';
    private time = 0;
    private timeAt = 0;
    private duration = 0;
    private title?: string;
    private loadedShare = 0;
    private rate = 1;
    private seekAt = 0;

    constructor(private readonly events: PlayerEvents) {}

    async load(place: HTMLElement, address: Address, startMs: number) {
        const { frame } = this;
        const params = new URLSearchParams({ playsinline: '1', dnt: '1', controls: '0', keyboard: '0', pip: '0', fullscreen: '0' });
        if (address.hash) params.set('h', address.hash);
        frame.src = `${HOST}/video/${address.videoId}?${params}`;
        frame.title = 'Vimeo';
        frame.allow = 'autoplay; encrypted-media; picture-in-picture';
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        frame.className = 'linkStage-video';
        place.append(frame);

        try {
            await loadScript(`${HOST}/api/player.js`);
        } catch {
            throw new LinkError('Unreachable', 'Vimeo');
        }
        const { Player: VimeoApi } = (window as unknown as { Vimeo: { Player: new (frame: HTMLIFrameElement) => Player } }).Vimeo;
        const player = new VimeoApi(frame);
        this.player = player;
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
            await Promise.race([
                player.ready(),
                new Promise((_resolve, reject) => {
                    timer = setTimeout(() => reject(new LinkError('NoEmbedding', 'timeout')), LOAD_TIMEOUT);
                })
            ]);
            this.duration = await player.getDuration();
            this.title = await player.getVideoTitle();
        } catch (err) {
            throw getProblem(err) ? err : new LinkError(readProblem(err as Error));
        } finally {
            clearTimeout(timer);
        }
        if (!this.duration) throw new LinkError(await this.findOutWhyEndless(player));

        this.listen(player);
        // Only the owner of a video can allow other speeds
        await player.setPlaybackRate(1).then(() => {
            this.speedSteps = 'fine';
        }).catch(ignore);
        if (startMs) this.seek(startMs);
    }

    /** Private videos and live broadcasts both say that they are 0 seconds long. Only playing tells which it is. */
    private async findOutWhyEndless(player: Player): Promise<LinkProblem> {
        try {
            await player.setMuted(true);
            await Promise.race([ player.play(), new Promise(resolve => {
                setTimeout(resolve, PLAY_TIMEOUT);
            }) ]);
        } catch (err) {
            if ([ 'PrivacyError', 'PasswordError' ].includes((err as Error).name)) return 'Private';
        }
        return 'Live';
    }

    private listen(player: Player) {
        const setTime = (seconds: number) => {
            this.time = seconds;
            this.timeAt = Date.now();
        };
        player.on('timeupdate', ({ seconds }) => setTime(seconds));
        player.on('progress', ({ percent }) => {
            this.loadedShare = percent;
        });
        player.on('playing', ({ seconds }) => {
            setTime(seconds ?? this.time);
            this.state = 'playing';
        });
        player.on('pause', () => {
            this.time = this.getTime() / 1000;
            this.timeAt = Date.now();
            this.state = 'paused';
        });
        player.on('bufferstart', () => {
            this.state = 'buffering';
        });
        player.on('bufferend', () => {
            this.timeAt = Date.now();
            if (this.state === 'buffering') this.state = 'playing';
        });
        player.on('seeked', ({ seconds }) => {
            setTime(seconds);
            if (Date.now() - this.seekAt > OWN_SEEK) this.events.onOwnSeek?.(seconds * 1000);
        });
        player.on('ended', () => {
            this.state = 'ended';
            this.events.onEnded();
        });
        player.on('error', data => {
            const { name, method } = data as unknown as { name: string, method?: string };
            // Everything that belongs to a call is answered there
            if (!method) this.events.onProblem(readProblem({ name } as Error));
        });
    }

    play() {
        this.player?.play().catch((err: Error) => {
            if (err.name === 'NotAllowedError') this.events.onBlocked();
        });
    }

    pause() {
        this.player?.pause().catch(ignore);
    }

    seek(positionMs: number) {
        this.seekAt = Date.now();
        this.time = positionMs / 1000;
        this.timeAt = Date.now();
        this.player?.setCurrentTime(this.time).catch(ignore);
    }

    getState() {
        return this.state;
    }

    /** It tells the time four times a second, in between the clock goes on for a moment. */
    getTime() {
        const since = this.state === 'playing' ? Math.min(Date.now() - this.timeAt, 600) : 0;
        return this.time * 1000 + since * this.rate;
    }

    getRealTime() {
        return this.time * 1000;
    }

    getDuration() {
        return this.duration * 1000;
    }

    getBufferedSeconds() {
        return Math.max(this.loadedShare * this.duration - this.time, 0);
    }

    setRate(rate: number) {
        if (this.speedSteps === 'none') return;
        this.time = this.getTime() / 1000;
        this.timeAt = Date.now();
        this.rate = rate;
        this.player?.setPlaybackRate(rate).catch(() => {
            this.rate = 1;
            this.speedSteps = 'none';
        });
    }

    getRate() {
        return this.rate;
    }

    setVolume(volume: number, isMuted: boolean) {
        this.player?.setVolume(volume).catch(ignore);
        this.player?.setMuted(isMuted).catch(ignore);
    }

    getTitle() {
        return this.title;
    }

    destroy() {
        this.player?.destroy().catch(ignore);
        this.player = undefined;
        this.frame.remove();
    }
}
