import { useSyncExternalStore } from 'react';

/** Nothing may lie on top of the player of a video site, so its page has places for what usually does. */
interface Slots {
    /** For invitations and the like. */
    notices?: HTMLElement
    /** For the panel with everything about the group. */
    panel?: HTMLElement
}

let slots: Slots = {};
const listeners = new Set<() => void>();

export const setSlots = (changes: Slots) => {
    slots = { ...slots, ...changes };
    listeners.forEach(listener => {
        listener();
    });
};

const getSlots = () => slots;
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const useSlots = () => useSyncExternalStore(subscribe, getSlots);
