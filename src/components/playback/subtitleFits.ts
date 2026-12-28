/**
 * Knows which subtitles match the film. The server finds it out by listening to it, which can take a minute the first time.
 */
import { ServerConnections } from 'lib/jellyfin-apiclient';

export type SubtitleFitState = 'Checking' | 'Fits' | 'Corrected' | 'DoesNotFit' | 'NotSure';

export interface SubtitleFit {
    Index: number
    State: SubtitleFitState
    /** By how much the server moved them at the start of the film, positive is later. */
    Milliseconds: number
    /** In how many parts they were moved, each by a different amount. */
    Parts: number
}

export type SubtitleFits = ReadonlyMap<number, SubtitleFit>;

const NOTHING: SubtitleFits = new Map();
/** Checking a new file of a known film takes a second, listening to a film a minute or more. */
const DELAYS = [ 1000, 1000, 2000, 3000, 5000 ];
const LONGEST_DELAY = 10000;
const GIVE_UP_AFTER = 20 * 60 * 1000;

export const loadSubtitleFits = async (sourceId: string): Promise<SubtitleFits> => {
    const api = ServerConnections.getApi();
    if (!api) return NOTHING;
    const response = await api.axiosInstance.request<SubtitleFit[]>({
        method: 'GET',
        url: `${api.basePath}/Videos/${sourceId}/Subtitles/Fits`,
        headers: { Authorization: api.authorizationHeader }
    });
    return new Map(response.data.map(i => [ i.Index, i ]));
};

let fits = NOTHING;
let watched: string | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let run = 0;
const listeners = new Set<() => void>();

const set = (value: SubtitleFits) => {
    fits = value;
    for (const listener of listeners) listener();
};

/** What is known about the film that is playing. */
export const getSubtitleFits = () => fits;

export const subscribeToSubtitleFits = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const unwatchSubtitleFits = () => {
    run++;
    clearTimeout(timer);
    watched = undefined;
    if (fits !== NOTHING) set(NOTHING);
};

/** Keeps asking until every track is checked. Call it again when there are new tracks. */
export const watchSubtitleFits = (sourceId: string) => {
    if (watched !== sourceId) unwatchSubtitleFits();
    watched = sourceId;
    clearTimeout(timer);

    const current = ++run;
    const started = Date.now();
    let attempt = 0;
    const ask = async () => {
        let isDone = false;
        try {
            const result = await loadSubtitleFits(sourceId);
            if (current !== run) return;
            set(result);
            isDone = ![ ...result.values() ].some(i => i.State === 'Checking');
        } catch (err) {
            console.warn('[subtitleFits] could not ask', err);
        }
        if (isDone || current !== run || Date.now() - started > GIVE_UP_AFTER) return;
        timer = setTimeout(ask, DELAYS[attempt++] ?? LONGEST_DELAY);
    };
    void ask();
};
