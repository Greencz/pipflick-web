import { useSyncExternalStore } from 'react';

import aloneIcon from './images/favicons/favicon.png';
import togetherIcon from './images/favicons/favicon-together.png';

/**
 * Alone, the app shows one robin. While this device watches with a group, it shows two.
 * The SyncPlay plugin says which, everything that draws the logo listens here.
 */
let isTogether = false;
const listeners = new Set<() => void>();

const getIsTogether = () => isTogether;

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const setTogether = (value: boolean) => {
    if (value === isTogether) return;
    isTogether = value;

    // The icon of the browser tab
    const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (link) link.href = value ? togetherIcon : aloneIcon;

    listeners.forEach(listener => {
        listener();
    });
};

/** Whether this device is watching with a group right now. */
export const useIsTogether = () => useSyncExternalStore(subscribe, getIsTogether);
