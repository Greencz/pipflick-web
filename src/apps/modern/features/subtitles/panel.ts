/** Opens the subtitles panel over the film. The buttons of the player are not React, so it has its own small store. */
let isOpen = false;
const listeners = new Set<() => void>();

export const isSubtitlesPanelOpen = () => isOpen;

export const subscribeToSubtitlesPanel = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const setSubtitlesPanelOpen = (open: boolean) => {
    if (open === isOpen) return;
    isOpen = open;
    listeners.forEach(listener => {
        listener();
    });
};

export const toggleSubtitlesPanel = () => setSubtitlesPanelOpen(!isOpen);
