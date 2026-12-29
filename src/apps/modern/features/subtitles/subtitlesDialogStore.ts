/** The film somebody gets subtitles for without starting it. The pages of films are not React, so it has its own small store. */
export interface SubtitlesTarget {
    sourceId: string
    name: string
    /** What was asked for: the film itself, or the series of an episode. */
    askedId?: string
}

let target: SubtitlesTarget | null = null;
const listeners = new Set<() => void>();

const set = (value: SubtitlesTarget | null) => {
    target = value;
    for (const listener of listeners) listener();
};

export const getSubtitlesTarget = () => target;

export const subscribeToSubtitlesDialog = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const openSubtitlesDialog = (value: SubtitlesTarget) => set(value);

export const closeSubtitlesDialog = () => set(null);
