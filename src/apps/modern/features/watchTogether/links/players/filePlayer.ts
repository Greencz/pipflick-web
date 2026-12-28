import type Hls from 'hls.js';

import { getBufferedSeconds } from 'plugins/syncPlay/core/catchUp';

import type { Address } from '../address';
import { LinkError, type LinkProblem } from '../types';
import type { LinkPlayer, PlayerEvents, PlayerState } from './types';

/** Milliseconds to find out how long a video is. */
const LOAD_TIMEOUT = 20000;
const ASK_TIMEOUT = 6000;
const HTTP_NOT_FOUND = [ 401, 403, 404, 410 ];

/** Asks an address, but not for ever. */
const ask = async (url: string, options: RequestInit) => {
    // eslint-disable-next-line compat/compat -- older browsers do not get this far
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ASK_TIMEOUT);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
};

/** The browser only says that it did not work. Asking for the address again tells why. */
export const explainFailure = async (url: string): Promise<LinkProblem> => {
    try {
        const response = await ask(url, { method: 'HEAD' });
        if (HTTP_NOT_FOUND.includes(response.status)) return 'NotFound';
        if (!response.ok) return 'Unreachable';
        return response.headers.get('content-type')?.startsWith('text/html') ? 'WebPage' : 'BadFormat';
    } catch { /* The site does not let other pages ask, or it is not there */ }

    try {
        await ask(url, { mode: 'no-cors', headers: { Range: 'bytes=0-1' } });
        return /\.(?:mp4|m4v|webm|mov|mkv|avi|ogv|m3u8|mp3|m4a)$/i.test(new URL(url).pathname) ? 'BadFormat' : 'WebPage';
    } catch {
        return 'Unreachable';
    }
};

/** Plays video files, and with the help of hls.js streams that come in pieces. */
export class FilePlayer implements LinkPlayer {
    readonly speedSteps = 'fine';
    readonly hasAds = false;
    readonly isEmbedded = false;
    private readonly video = document.createElement('video');
    private hls?: Hls;

    constructor(private readonly events: PlayerEvents) {
        this.video.playsInline = true;
        this.video.preload = 'auto';
        this.video.className = 'linkStage-video';
        this.video.addEventListener('ended', () => this.events.onEnded());
    }

    async load(place: HTMLElement, address: Address, startMs: number) {
        place.append(this.video);
        const { video } = this;
        // What hls.js finds out is more exact than what the video element says
        let streamProblem: LinkProblem | undefined;

        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => reject(new LinkError('Unreachable', 'timeout')), LOAD_TIMEOUT);
            const fail = (error: LinkError) => {
                clearTimeout(timer);
                reject(error);
            };
            video.addEventListener('loadedmetadata', () => {
                clearTimeout(timer);
                resolve();
            }, { once: true });
            video.addEventListener('error', () => {
                if (streamProblem) return;
                explainFailure(address.url).then(problem => fail(new LinkError(problem))).catch(() => fail(new LinkError('Unknown')));
            }, { once: true });

            if (address.kind === 'Stream') {
                this.loadStream(address.url, problem => {
                    streamProblem = problem;
                    fail(new LinkError(problem));
                }).catch(() => fail(new LinkError('Unknown')));
            } else {
                video.src = address.url;
            }
        });

        // A live broadcast has no end, so there is no common place to be at
        if (video.duration === Infinity) throw new LinkError('Live');
        // Some browsers play the sound of a video whose picture they do not understand
        if (!video.videoWidth) throw new LinkError('BadFormat', 'no picture');
        if (startMs) video.currentTime = startMs / 1000;
        video.addEventListener('error', () => {
            if (video.error) this.events.onProblem('Unreachable');
        });
    }

    private async loadStream(url: string, onProblem: (problem: LinkProblem) => void) {
        const { default: HlsPlayer } = await import('hls.js/dist/hls.js') as { default: typeof Hls };
        if (!HlsPlayer.isSupported()) {
            // Safari on a phone plays them by itself
            this.video.src = url;
            return;
        }

        const hls = new HlsPlayer({ lowLatencyMode: false, backBufferLength: 90 });
        let hasPicture = false;
        this.hls = hls;
        hls.on(HlsPlayer.Events.LEVEL_LOADED, (_event, data) => {
            if (data.details.live && !hasPicture) onProblem('Live');
        });
        hls.on(HlsPlayer.Events.FRAG_BUFFERED, () => {
            hasPicture = true;
        });
        hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
            if (!data.fatal) return;
            if (hasPicture && data.type === HlsPlayer.ErrorTypes.NETWORK_ERROR) {
                // The connection dropped, the group sees that this one waits
                setTimeout(() => this.hls?.startLoad(), 2000);
                return;
            }
            if (hasPicture && data.type === HlsPlayer.ErrorTypes.MEDIA_ERROR) {
                hls.recoverMediaError();
                return;
            }
            const status = data.response?.code ?? 0;
            if (HTTP_NOT_FOUND.includes(status)) {
                onProblem('NotFound');
            } else if (data.type !== HlsPlayer.ErrorTypes.NETWORK_ERROR || status) {
                onProblem('BadFormat');
            } else {
                // No answer at all: either nobody is there, or the site does not share with other pages
                void explainFailure(url).then(problem => onProblem(problem === 'Unreachable' ? 'Unreachable' : 'NotShared'));
            }
        });
        hls.loadSource(url);
        hls.attachMedia(this.video);
    }

    play() {
        this.video.play().catch((err: DOMException) => {
            if (err.name === 'NotAllowedError') this.events.onBlocked();
        });
    }

    pause() {
        this.video.pause();
    }

    seek(positionMs: number) {
        this.video.currentTime = positionMs / 1000;
    }

    getState(): PlayerState {
        const { video } = this;
        if (video.ended) return 'ended';
        if (video.paused) return 'paused';
        return video.seeking || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA ? 'buffering' : 'playing';
    }

    getTime() {
        return this.video.currentTime * 1000;
    }

    getRealTime() {
        return this.getTime();
    }

    getDuration() {
        return Number.isFinite(this.video.duration) ? this.video.duration * 1000 : 0;
    }

    getBufferedSeconds() {
        return getBufferedSeconds(this.video);
    }

    setRate(rate: number) {
        this.video.playbackRate = rate;
    }

    getRate() {
        return this.video.playbackRate;
    }

    setVolume(volume: number, isMuted: boolean) {
        this.video.volume = volume;
        this.video.muted = isMuted;
    }

    getTitle() {
        return undefined;
    }

    destroy() {
        this.hls?.destroy();
        this.hls = undefined;
        this.video.pause();
        this.video.removeAttribute('src');
        this.video.load();
        this.video.remove();
    }
}
