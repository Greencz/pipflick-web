import { useSyncExternalStore } from 'react';

/** The parts of an update of the group's state that say who paused. */
export interface Pause {
    userId?: string
    /** It stood still already when this device came. */
    isOlder?: boolean
    /** It happened just now, so it is worth a line over the picture. */
    isNew: boolean
}

const NEW_FOR = 5000;
const NOBODY: Pause = { isNew: false };

let pause = NOBODY;
let timer: ReturnType<typeof setTimeout>;
const listeners = new Set<() => void>();

const set = (next: Pause) => {
    if (next === pause) return;
    pause = next;
    listeners.forEach(listener => {
        listener();
    });
};

export const forgetPause = () => {
    clearTimeout(timer);
    set(NOBODY);
};

/** A pause lasts until it plays on. Waiting for somebody in between changes nothing about who paused. */
export const notePause = (state: string, reason: string, userId?: string | null) => {
    if (state === 'Playing' || state === 'Idle' || reason === 'Unpause') {
        forgetPause();
    } else if (reason === 'Pause') {
        clearTimeout(timer);
        set(userId ? { userId, isNew: true } : NOBODY);
        timer = setTimeout(() => {
            if (pause.isNew) set({ ...pause, isNew: false });
        }, NEW_FOR);
    } else if (state === 'Paused' && pause === NOBODY) {
        clearTimeout(timer);
        set({ isOlder: true, isNew: true });
        timer = setTimeout(() => {
            if (pause.isNew) set({ ...pause, isNew: false });
        }, NEW_FOR);
    }
};

export const getPause = () => pause;
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const usePause = () => useSyncExternalStore(subscribe, getPause);
