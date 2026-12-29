import type { Address } from '../address';
import type { LinkProblem } from '../types';

export type PlayerState = 'idle' | 'playing' | 'paused' | 'buffering' | 'ended';

/** How well a player follows small corrections of its speed. */
export type SpeedSteps = 'fine' | 'coarse' | 'none';

export interface PlayerEvents {
    /** The browser wants a tap first. */
    onBlocked: () => void
    onProblem: (problem: LinkProblem) => void
    onEnded: () => void
    /** Somebody used the controls inside of the player. */
    onOwnSeek?: (positionMs: number) => void
}

/** What plays an address. One class for each kind, so that the rest does not have to care. */
export interface LinkPlayer {
    readonly speedSteps: SpeedSteps
    /** An advertisement can stop it, without telling anybody. */
    readonly hasAds: boolean
    /** Nothing may lie on top of it. */
    readonly isEmbedded: boolean
    /** Gets everything ready, without starting. */
    load: (place: HTMLElement, address: Address, startMs: number) => Promise<void>
    play: () => void
    pause: () => void
    seek: (positionMs: number) => void
    getState: () => PlayerState
    getTime: () => number
    /** The time without any guessing in between, so that it stands still when the picture does. */
    getRealTime: () => number
    /** 0 until it is known. */
    getDuration: () => number
    /** Whether it turned out to be a broadcast, which has no beginning and no end. Most players say so while they load. */
    isLive?: () => boolean
    getBufferedSeconds: () => number
    setRate: (rate: number) => void
    getRate: () => number
    setVolume: (volume: number, isMuted: boolean) => void
    getTitle: () => string | undefined
    destroy: () => void
}
