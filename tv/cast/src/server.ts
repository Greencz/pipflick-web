/** The PipFlick of whoever sends. Its address and the key to it come with every message, nothing of it is kept. */
/* eslint-disable compat/compat -- everything here is in the oldest Chrome that a Cast device has */
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { DeviceProfile } from '@jellyfin/sdk/lib/generated-client/models/device-profile';
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';

import type { Report } from './stream';
import type { Line } from './subtitles';

export interface Access {
    address: string
    token: string
    userId: string
    /** What the TV is called. */
    device: string
}

/** Why something did not work: `unreachable`, `refused`, or a code of the server. */
export class Failure extends Error {
    constructor(readonly code: string) {
        super(code);
        this.name = 'Failure';
        // Without it, a class made for old browsers is not a Failure
        Object.setPrototypeOf(this, Failure.prototype);
    }
}

type Query = Record<string, string | number | boolean | undefined>;

export interface Wishes {
    startPositionTicks?: number
    mediaSourceId?: string | null
    audioStreamIndex?: number | null
    subtitleStreamIndex?: number | null
    /** Picture and sound are both made anew for this TV, because they did not play as they are. */
    isConverted?: boolean
}

export interface PlaybackInfo {
    MediaSources?: MediaSourceInfo[]
    PlaySessionId?: string
    ErrorCode?: string
}

const DEVICE_KEY = 'pipflick-cast-device';
/** How long an answer may take. A disk that sleeps needs a while. */
const PATIENCE = 30000;
const TEST_SIZES = [ 5e5, 1e6, 2e6, 4e6, 8e6 ];
const TEST_PATIENCE = 5000;
/** When a test takes so long, a bigger one would not say more. */
const TEST_ENOUGH = 1500;
const CAREFUL_BITRATE = 3e6;
/** Nothing a TV can show needs more, and far above it the server does not understand the number any more. */
const MAX_BITRATE = 120e6;
const TEST_KEPT = 10 * 60 * 1000;

let device = '';
/** The same one each time, so that the server knows this TV again. */
const getDeviceId = () => {
    try {
        device = device || localStorage.getItem(DEVICE_KEY) || '';
    } catch { /* a TV that keeps nothing */ }
    if (!device) {
        device = Array.from(crypto.getRandomValues(new Uint8Array(16)), i => i.toString(16).padStart(2, '0')).join('');
        try {
            localStorage.setItem(DEVICE_KEY, device);
        } catch { /* a new one next time */ }
    }
    return device;
};

export const getAuthorization = ({ token, device: name }: Access) => (
    // The server looks for this name, and then leaves the device of the phone or computer alone, whose key this is
    `MediaBrowser Client="Chromecast", Device="${encodeURIComponent(name)}", DeviceId="${getDeviceId()}", Version="1.0", Token="${encodeURIComponent(token)}"`
);

const measured = new Map<string, { bitrate: number, at: number }>();

export const makeServer = (access: Access) => {
    const { address, userId } = access;

    const send = async (method: string, path: string, query: Query = {}, body?: unknown, patience = PATIENCE) => {
        const params = Object.entries(query).filter(([ , value ]) => value !== undefined).map(([ key, value ]) => `${key}=${encodeURIComponent(String(value))}`);
        const url = `${address}/${path}`;
        const stop = new AbortController();
        const timer = setTimeout(() => stop.abort(), patience);
        try {
            const response = await fetch(params.length ? `${url}?${params.join('&')}` : url, {
                method,
                headers: { Authorization: getAuthorization(access), ...(body ? { 'Content-Type': 'application/json' } : {}) },
                body: body ? JSON.stringify(body) : undefined,
                signal: stop.signal
            });
            // Read here, so that it counts as slow as well when the answer comes in small drops
            const data = await response.arrayBuffer();
            if (response.status === 401 || response.status === 403) throw new Failure('refused');
            if (!response.ok) throw new Failure(`server ${response.status}`);
            return data;
        } catch (err) {
            throw err instanceof Failure ? err : new Failure('unreachable');
        } finally {
            clearTimeout(timer);
        }
    };

    const readJson = (data: ArrayBuffer) => JSON.parse(new TextDecoder().decode(data));
    const get = async <T>(path: string, query?: Query): Promise<T> => readJson(await send('GET', path, query));
    const getItems = async (query: Query) => (
        (await get<{ Items?: BaseItemDto[] }>('Items', { userId, excludeLocationTypes: 'Virtual', limit: 300, ...query })).Items ?? []
    );
    const getItem = (id: string) => get<BaseItemDto>(`Items/${id}`, { userId });

    /** One episode goes on with the ones after it, unless somebody switched that off. */
    const getFollowing = async (item: BaseItemDto) => {
        const [ me, episode ] = await Promise.all([
            get<{ Configuration?: { EnableNextEpisodeAutoPlay?: boolean } }>('Users/Me'), getItem(item.Id!)
        ]);
        if (!me.Configuration?.EnableNextEpisodeAutoPlay || !episode.SeriesId) return [ episode ];
        const { Items } = await get<{ Items?: BaseItemDto[] }>(`Shows/${episode.SeriesId}/Episodes`, { userId, isMissing: false, startItemId: episode.Id });
        // It may be one that the list does not have, as a special
        return Items?.some(i => i.Id === episode.Id) ? Items : [ episode ];
    };

    return {
        address,
        token: access.token,
        getItem,

        /** What is behind the things somebody chose: the songs of an album, the episodes that follow. */
        async open(items: BaseItemDto[], isWithFollowing: boolean): Promise<BaseItemDto[]> {
            const [ first ] = items;
            const all = { filters: 'IsNotFolder', recursive: true, sortBy: 'SortName' };
            switch (first?.Type) {
                case 'Playlist':
                    return getItems({ parentId: first.Id });
                case 'MusicArtist':
                    return getItems({ ...all, artistIds: first.Id, mediaTypes: 'Audio' });
                case 'MusicGenre':
                    return getItems({ ...all, genreIds: first.Id, mediaTypes: 'Audio' });
            }
            if (first?.IsFolder) return getItems({ ...all, parentId: first.Id, mediaTypes: 'Audio,Video' });
            if (isWithFollowing && items.length === 1 && first.Type === 'Episode') return getFollowing(first);
            return items;
        },

        shuffle: (item: BaseItemDto) => getItems({
            filters: 'IsNotFolder', recursive: true, sortBy: 'Random', limit: 50, mediaTypes: 'Audio,Video',
            ...(item.Type === 'MusicArtist' && { artistIds: item.Id }),
            ...(item.Type === 'MusicGenre' && { genreIds: item.Id }),
            ...(![ 'MusicArtist', 'MusicGenre' ].includes(item.Type ?? '') && { parentId: item.Id })
        }),

        getSimilar: async (item: BaseItemDto) => (
            (await get<{ Items?: BaseItemDto[] }>(`Items/${item.Id}/InstantMix`, { userId, limit: 50 })).Items ?? []
        ),

        async getPlaybackInfo(id: string, profile: DeviceProfile, bitrate: number, wishes: Wishes): Promise<PlaybackInfo> {
            return readJson(await send('POST', `Items/${id}/PlaybackInfo`, { userId }, {
                DeviceProfile: profile,
                MaxStreamingBitrate: bitrate,
                StartTimeTicks: wishes.startPositionTicks ?? 0,
                MediaSourceId: wishes.mediaSourceId ?? undefined,
                AudioStreamIndex: wishes.audioStreamIndex ?? undefined,
                SubtitleStreamIndex: wishes.subtitleStreamIndex ?? undefined,
                AutoOpenLiveStream: true,
                ...(wishes.isConverted && { EnableDirectPlay: false, EnableDirectStream: false, AllowVideoStreamCopy: false, AllowAudioStreamCopy: false })
            }));
        },

        /** Every trouble with these is quiet: the film goes on. */
        report: (kind: 'start' | 'progress' | 'stop', report: Report) => (
            send('POST', { start: 'Sessions/Playing', progress: 'Sessions/Playing/Progress', stop: 'Sessions/Playing/Stopped' }[kind], {}, report).catch(() => undefined)
        ),

        stopConverting: (playSessionId: string) => (
            send('DELETE', 'Videos/ActiveEncodings', { deviceId: getDeviceId(), playSessionId }).catch(() => undefined)
        ),

        /** The lines of a subtitle track. How far somebody moved it is only known to PipFlick, not to Jellyfin. */
        async getLines(url: string, sourceId: string, index: number) {
            const load = async () => {
                const response = await fetch(url);
                if (!response.ok) throw new Failure(`server ${response.status}`);
                return (await response.json() as { TrackEvents?: Line[] }).TrackEvents ?? [];
            };
            const [ lines, timings ] = await Promise.all([
                load(), get<{ Index: number, Milliseconds: number }[]>(`Videos/${sourceId}/Subtitles/Timings`).catch(() => [])
            ]);
            return { lines, later: timings.find(i => i.Index === index)?.Milliseconds ?? 0 };
        },

        /** How many bits a second come through, with some room left. */
        async measure() {
            const known = measured.get(address);
            if (known && Date.now() - known.at < TEST_KEPT) return known.bitrate;
            let bitrate = 0;
            try {
                for (const size of TEST_SIZES) {
                    const start = performance.now();
                    await send('GET', 'Playback/BitrateTest', { size }, undefined, TEST_PATIENCE);
                    const took = Math.max(1, performance.now() - start);
                    bitrate = size * 8000 / took;
                    if (took > TEST_ENOUGH) break;
                }
            } catch (err) {
                // Too slow for a bigger one is an answer as well
                if (!bitrate && err instanceof Failure && err.code === 'refused') throw err;
            }
            bitrate = Math.min(MAX_BITRATE, Math.round(bitrate * 0.8) || CAREFUL_BITRATE);
            measured.set(address, { bitrate, at: Date.now() });
            return bitrate;
        }
    };
};

export type Server = ReturnType<typeof makeServer>;
/* eslint-enable compat/compat */
