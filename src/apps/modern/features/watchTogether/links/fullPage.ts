import { useSyncExternalStore } from 'react';
import screenfull from 'screenfull';

import { isInApp } from 'apps/modern/features/phone/phone';
import shell from 'scripts/shell';

/**
 * Full screen for the page of a link. A browser has its own. The app hides its bars and turns the phone
 * the same way as for a film, and the page only changes its layout.
 */
const FULL_PAGE = 'isFullPage';

const listeners = new Set<() => void>();
let isFullInApp = false;

const setInApp = (isFull: boolean) => {
    if (isFull === isFullInApp) return;
    isFullInApp = isFull;
    document.documentElement.classList.toggle(FULL_PAGE, isFull);
    if (isFull) shell.enableFullscreen();
    else shell.disableFullscreen();
    for (const listener of listeners) listener();
};

/** A film is wider than high, so a phone turns. Computers and some browsers don't know how. */
const turn = () => {
    // eslint-disable-next-line compat/compat -- where it is missing, nothing turns
    const orientation = window.screen.orientation as { lock?: (to: string) => Promise<void> } | undefined;
    if (screenfull.isFullscreen) orientation?.lock?.('landscape').catch(() => { /* it stays as it is */ });
};

export const canBeFull = () => isInApp() || screenfull.isEnabled;

export const isFullPage = () => isFullInApp || !!screenfull.isFullscreen;

export const toggleFullPage = () => {
    if (isInApp()) setInApp(!isFullInApp);
    else if (screenfull.isEnabled) screenfull.toggle().then(turn).catch(() => { /* the browser said no */ });
};

/** The page goes away. A browser keeps its full screen, as it does for films. */
export const leaveFullPage = () => setInApp(false);

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (screenfull.isEnabled) screenfull.on('change', listener);
    return () => {
        listeners.delete(listener);
        if (screenfull.isEnabled) screenfull.off('change', listener);
    };
};

export const useFullPage = () => useSyncExternalStore(subscribe, isFullPage);

/** Only in the app: a browser has its own way back out of full screen */
export const useIsFullInApp = () => useSyncExternalStore(subscribe, () => isFullInApp);
