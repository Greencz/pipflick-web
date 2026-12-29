/** Tells the player and the page of the film that there are new subtitles. */
const listeners = new Set<(sourceId: string) => void>();

export const subscribeToNewSubtitles = (listener: (sourceId: string) => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const announceNewSubtitles = (sourceId: string) => {
    for (const listener of listeners) listener(sourceId);
};
