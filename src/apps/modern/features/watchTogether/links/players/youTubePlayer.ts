import globalize from 'lib/globalize';

import { type Address, isNumericHost } from '../address';
import { LinkError, type LinkProblem } from '../types';
import { loadScript } from './loadScript';
import type { LinkPlayer, PlayerEvents, PlayerState } from './types';

/** The part of YouTube's player we use, see https://developers.google.com/youtube/iframe_api_reference */
interface Player {
    playVideo: () => void
    pauseVideo: () => void
    seekTo: (seconds: number, allowSeekAhead: boolean) => void
    getPlayerState: () => number
    getCurrentTime: () => number
    getDuration: () => number
    getVideoLoadedFraction: () => number
    setPlaybackRate: (rate: number) => void
    getPlaybackRate: () => number
    setVolume: (volume: number) => void
    mute: () => void
    unMute: () => void
    /** What the player said last. getCurrentTime() goes on by itself for up to a second. */
    playerInfo?: { currentTime?: number }
    getVideoData?: () => { title?: string, isLive?: boolean }
    destroy: () => void
}

interface PlayerApi {
    Player: new (frame: HTMLIFrameElement, options: { events: Record<string, (event: { data: number }) => void> }) => Player
    ready: (callback: () => void) => void
}

const HOST = 'https://www.youtube.com';
const LOAD_TIMEOUT = 20000;
/** Milliseconds without any sign after which the browser most likely wants a tap. */
const START_TIMEOUT = 10000;

const UNSTARTED = -1;
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;
const CUED = 5;

/** Nothing on YouTube is longer. A broadcast without an end counts from whenever it began. */
const LONGEST = 48 * 3600 * 1000;

const PROBLEMS: Record<number, LinkProblem> = {
    2: 'NotFound',
    5: 'BadFormat',
    100: 'NotFound',
    101: 'NoEmbedding',
    150: 'NoEmbedding',
    153: 'NoEmbedding'
};

/** Opened by numbers, PipFlick looks to YouTube like no website at all, and many music videos want one. */
const getProblem = (code: number): LinkProblem => {
    const problem = PROBLEMS[code] ?? 'Unknown';
    return problem === 'NoEmbedding' && isNumericHost() ? 'NoEmbeddingByNumber' : problem;
};

/** YouTube wants at least this much room, and nothing on top of it. */
export class YouTubePlayer implements LinkPlayer {
    readonly speedSteps = 'coarse';
    readonly hasAds = true;
    readonly isEmbedded = true;
    private readonly frame = document.createElement('iframe');
    private player?: Player;
    private state = UNSTARTED;
    private startTimer?: ReturnType<typeof setTimeout>;
    private hasShownLife = false;

    constructor(private readonly events: PlayerEvents) {}

    async load(place: HTMLElement, address: Address, startMs: number) {
        const { frame } = this;
        const params = new URLSearchParams({
            enablejsapi: '1',
            origin: window.location.origin,
            // Our own controls are below the picture. Theirs would only move one person
            controls: '0',
            disablekb: '1',
            fs: '0',
            rel: '0',
            playsinline: '1',
            // eslint-disable-next-line @typescript-eslint/naming-convention -- their name
            iv_load_policy: '3',
            hl: globalize.getCurrentLocale() ?? 'en',
            start: `${Math.floor(startMs / 1000)}`
        });
        frame.src = `${HOST}/embed/${address.videoId}?${params}`;
        frame.title = 'YouTube';
        frame.allow = 'autoplay; encrypted-media; picture-in-picture';
        // The app tells nobody where it is, but YouTube refuses to play without knowing the site
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        frame.className = 'linkStage-video';
        place.append(frame);

        try {
            await loadScript(`${HOST}/iframe_api`);
        } catch {
            throw new LinkError('Unreachable', 'YouTube');
        }
        const api = (window as unknown as { YT: PlayerApi }).YT;
        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => reject(new LinkError('Unreachable', 'YouTube')), LOAD_TIMEOUT);
            api.ready(() => {
                this.player = new api.Player(frame, {
                    events: {
                        onReady: () => {
                            clearTimeout(timer);
                            resolve();
                        },
                        onError: ({ data }) => {
                            clearTimeout(timer);
                            clearTimeout(this.startTimer);
                            const problem = getProblem(data);
                            reject(new LinkError(problem, `${data}`));
                            this.events.onProblem(problem);
                        },
                        onStateChange: ({ data }) => this.onState(data),
                        onAutoplayBlocked: () => this.onBlocked()
                    }
                });
            });
        });
        if (this.isLive()) throw new LinkError('Live');
    }

    /** The player only finds out after it started, so ask again while it plays. */
    isLive() {
        return !!this.player?.getVideoData?.()?.isLive || this.getDuration() > LONGEST;
    }

    private onState(state: number) {
        this.state = state;
        if (state === PLAYING || state === BUFFERING) {
            this.hasShownLife = true;
            clearTimeout(this.startTimer);
        }
        if (state === ENDED) this.events.onEnded();
    }

    private onBlocked() {
        clearTimeout(this.startTimer);
        this.events.onBlocked();
    }

    play() {
        this.player?.playVideo();
        clearTimeout(this.startTimer);
        if (this.hasShownLife) return;
        this.startTimer = setTimeout(() => {
            if (this.state === CUED || this.state === PAUSED) this.onBlocked();
        }, START_TIMEOUT);
    }

    pause() {
        clearTimeout(this.startTimer);
        this.player?.pauseVideo();
    }

    seek(positionMs: number) {
        this.player?.seekTo(positionMs / 1000, true);
    }

    getState(): PlayerState {
        switch (this.state) {
            case PLAYING: return 'playing';
            case PAUSED: return 'paused';
            case BUFFERING: return 'buffering';
            case ENDED: return 'ended';
            default: return 'idle';
        }
    }

    getTime() {
        return (this.player?.getCurrentTime?.() ?? 0) * 1000;
    }

    getRealTime() {
        const seconds = this.player?.playerInfo?.currentTime;
        return seconds === undefined ? this.getTime() : seconds * 1000;
    }

    getDuration() {
        return (this.player?.getDuration?.() ?? 0) * 1000;
    }

    getBufferedSeconds() {
        return Math.max((this.player?.getVideoLoadedFraction?.() ?? 0) * this.getDuration() - this.getTime(), 0) / 1000;
    }

    setRate(rate: number) {
        this.player?.setPlaybackRate(rate);
    }

    getRate() {
        return this.player?.getPlaybackRate?.() ?? 1;
    }

    setVolume(volume: number, isMuted: boolean) {
        this.player?.setVolume(Math.round(volume * 100));
        if (isMuted) this.player?.mute();
        else this.player?.unMute();
    }

    getTitle() {
        return this.player?.getVideoData?.().title || undefined;
    }

    destroy() {
        clearTimeout(this.startTimer);
        try {
            this.player?.destroy();
        } catch { /* it was never ready */ }
        this.player = undefined;
        this.frame.remove();
    }
}
