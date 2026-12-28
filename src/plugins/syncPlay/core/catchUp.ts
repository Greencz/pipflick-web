/** What a group does when somebody falls behind. */
export type BehindMode = 'PauseEveryone' | 'CatchUp' | 'ShowOnly';

/** Nobody sees a difference this small. */
const START_MS = 150;
const STOP_MS = 40;
/** This is how much faster it may go before voices sound wrong. */
const MAX_FASTER = 0.25;
const MAX_SLOWER = 0.15;
const STEP = 0.05;
/** Going faster with less than this loaded would only stop the film again. */
const MIN_BUFFER_SECONDS = 2;

/**
 * How fast to play to be with the group again.
 * @param behindMs How far behind this player is, negative when it is ahead.
 * @param currentRate How fast it is playing now.
 * @param bufferedSeconds How much of the film is already loaded.
 */
export const getCatchUpRate = (behindMs: number, currentRate: number, bufferedSeconds: number) => {
    const distance = Math.abs(behindMs);
    if (distance < (currentRate === 1 ? START_MS : STOP_MS)) return 1;
    if (behindMs > 0 && bufferedSeconds < MIN_BUFFER_SECONDS) return 1;

    const change = Math.round(distance / 8000 / STEP) * STEP;
    const rate = behindMs > 0 ?
        1 + Math.min(Math.max(change, STEP), MAX_FASTER) :
        1 - Math.min(Math.max(change, STEP), MAX_SLOWER);
    return Math.round(rate * 100) / 100;
};

/** The nearest speeds YouTube offers. */
const COARSE_FASTER = 1.25;
const COARSE_SLOWER = 0.75;
const COARSE_START_MS = 350;
const COARSE_STOP_MS = 90;

/** The speed for a player that only knows a few of them. */
export const getCoarseRate = (behindMs: number, currentRate: number) => {
    const distance = Math.abs(behindMs);
    const isCorrecting = behindMs > 0 ? currentRate > 1 : currentRate < 1;
    if (distance < (isCorrecting ? COARSE_STOP_MS : COARSE_START_MS)) return 1;
    return behindMs > 0 ? COARSE_FASTER : COARSE_SLOWER;
};

/** How many seconds of the film are loaded after the current position. */
export const getBufferedSeconds = (video: HTMLVideoElement | null) => {
    if (!video) return 0;
    for (let i = 0; i < video.buffered.length; i++) {
        if (video.buffered.start(i) <= video.currentTime + 0.1 && video.buffered.end(i) >= video.currentTime) {
            return video.buffered.end(i) - video.currentTime;
        }
    }
    return 0;
};
