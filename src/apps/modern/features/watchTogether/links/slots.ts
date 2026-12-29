import { useSyncExternalStore } from 'react';

/** Where things go that usually lie over the page. Nothing may lie on top of the player of a video site or on a form. */
interface Slots {
    /** For invitations and the like. */
    notices?: HTMLElement
    /** For the panel with everything about the group. */
    panel?: HTMLElement
    /** The panel shows a list with the invitations, so they are not shown twice. */
    isListed?: boolean
    /** The group the panel shows. What its page says needs no card over it. */
    shownId?: string
    /** The list of the bell is open, and tells the same. */
    isBellOpen?: boolean
    /** The group whose invitation fills the page, with its own buttons. */
    invitationId?: string
}

let slots: Slots = {};
const listeners = new Set<() => void>();

export const setSlots = (changes: Slots) => {
    slots = { ...slots, ...changes };
    listeners.forEach(listener => {
        listener();
    });
};

export const getSlots = () => slots;
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const useSlots = () => useSyncExternalStore(subscribe, getSlots);
