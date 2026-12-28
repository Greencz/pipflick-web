/**
 * Remembers how far someone moved the subtitles of a film. The server keeps it, so it is the same on every device.
 */
import { ServerConnections } from 'lib/jellyfin-apiclient';

interface SubtitleTiming {
    Index: number
    /** Positive shows them later. */
    Milliseconds: number
}

const SAVE_DELAY = 800;
/** The furthest a track can be moved. */
export const MAX_TIMING = 10 * 60 * 1000;

const loaded = new Map<string, Promise<Map<number, number>>>();
const saves = new Map<string, ReturnType<typeof setTimeout>>();

const request = async <T>(method: 'GET' | 'POST', sourceId: string, data?: SubtitleTiming) => {
    const api = ServerConnections.getApi();
    if (!api) throw new Error('No server');
    const response = await api.axiosInstance.request<T>({
        method,
        url: `${api.basePath}/Videos/${sourceId}/Subtitles/Timings`,
        data,
        headers: { Authorization: api.authorizationHeader }
    });
    return response.data;
};

/** Forgets what was loaded, because the film has new tracks. */
export const reloadTimings = (sourceId: string) => {
    loaded.delete(sourceId);
};

/** How many milliseconds later a track should be shown. */
export const getTiming = async (sourceId: string, index: number) => {
    let timings = loaded.get(sourceId);
    if (!timings) {
        timings = request<SubtitleTiming[]>('GET', sourceId).then(list => new Map(list.map(i => [ i.Index, i.Milliseconds ])));
        loaded.set(sourceId, timings);
        timings.catch(() => {
            loaded.delete(sourceId);
        });
    }
    return (await timings).get(index) ?? 0;
};

export const saveTiming = async (sourceId: string, index: number, milliseconds: number) => {
    const timings = await (loaded.get(sourceId) ?? new Map<number, number>());
    timings.set(index, milliseconds);
    loaded.set(sourceId, Promise.resolve(timings));

    const key = `${sourceId} ${index}`;
    clearTimeout(saves.get(key));
    saves.set(key, setTimeout(() => {
        saves.delete(key);
        request('POST', sourceId, { Index: index, Milliseconds: milliseconds }).catch(err => {
            console.error('[subtitleTimings] could not save', err);
        });
    }, SAVE_DELAY));
};
