import type { Api } from '@jellyfin/sdk/lib/api';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { QueryObserver, useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { queryClient } from 'utils/query/queryClient';

import { request } from '../social/api';

import type { StopAnswer } from './StopDialog';
import type { AskOutcome, DiscoverList, DiscoverPage, MediaAbout, MediaKind, MediaQuality, MediaRequest, MediaRequests, MediaSearch, MediaTitle, QualityOffer, RequestSettings, SeriesSeasons } from './types';
import { isBetter } from './quality';
import { countNews } from './utils';

const REQUESTS_KEY = [ 'Social', 'Requests' ];
const MOST_HERE = 12;

export const refreshRequests = () => queryClient.invalidateQueries({ queryKey: REQUESTS_KEY });

const getRequestsQuery = (api: Api, userId: string) => ({
    queryKey: [ ...REQUESTS_KEY, userId ],
    queryFn: () => request<MediaRequests>(api, 'GET', 'Requests')
});

/** Whether the server has something to download with. For pages that are not React. */
export const canAskHere = async (api: Api, userId: string) => (
    (await queryClient.fetchQuery({ ...getRequestsQuery(api, userId), staleTime: 60 * 1000 })).IsAvailable
);

const getLookInterval = (requests?: MediaRequests) => (requests?.Items.some(i => i.State === 'OnItsWay') ? 5 : 60) * 1000;

/** Follows what was asked for until the returned function is called. For pages that are not React. */
export const watchRequests = (api: Api, userId: string, onChange: (requests: MediaRequest[]) => void) => (
    new QueryObserver(queryClient, {
        ...getRequestsQuery(api, userId),
        refetchInterval: query => getLookInterval(query.state.data)
    }).subscribe(({ data }) => {
        if (data) onChange(data.Items);
    })
);

/** What was asked for. Looks more often while something is being downloaded. */
export const useRequests = (isWatching = false) => {
    const { api, user } = useApi();
    return useQuery({
        ...getRequestsQuery(api!, user?.Id ?? ''),
        refetchInterval: query => isWatching ? getLookInterval(query.state.data) : 60 * 1000,
        enabled: !!api && !!user
    });
};

/** How many requests this user should look at. */
export const useRequestNews = () => {
    const { user } = useApi();
    const { data } = useRequests();
    return countNews(data?.Items, user?.Id, user?.Policy?.IsAdministrator);
};

export const useMediaSearch = (term: string) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...REQUESTS_KEY, 'Search', user?.Id, term ],
        queryFn: () => request<MediaSearch>(api!, 'GET', `Requests/Search?term=${encodeURIComponent(term)}`),
        staleTime: 5 * 60 * 1000,
        // Radarr and Sonarr are slow the first time they look for something, and quick after that
        refetchInterval: ({ state }) => state.data?.IsIncomplete && state.dataUpdateCount < 4 ? 5000 : false,
        enabled: !!api && !!user && term.length > 1
    });
};

/** Films and series with that title that can be watched right away. */
export const useHereSearch = (term: string) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...REQUESTS_KEY, 'Here', user?.Id, term ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getItems({
            userId: user?.Id,
            searchTerm: term,
            includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ],
            recursive: true,
            limit: MOST_HERE
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user && term.length > 1
    });
};

/** Films or series that are not here, page by page. */
export const useDiscover = (kind: MediaKind, list: DiscoverList, genre?: number, filters: Record<string, string> = {}, isEnabled = true) => {
    const { api, user } = useApi();
    const language = globalize.getCurrentLocale() ?? 'en';
    return useInfiniteQuery({
        queryKey: [ ...REQUESTS_KEY, 'Discover', user?.Id, kind, list, genre, filters, language ],
        queryFn: ({ pageParam }) => {
            const query = new URLSearchParams({ kind, list, page: String(pageParam), language, ...filters });
            if (genre) query.set('genre', String(genre));
            return request<DiscoverPage>(api!, 'GET', `Requests/Discover?${query}`);
        },
        initialPageParam: 1,
        getNextPageParam: (last, _, page) => last.HasMore ? page + 1 : undefined,
        staleTime: 5 * 60 * 1000,
        enabled: !!api && !!user && isEnabled
    });
};

/** Which seasons a series has, and what is here of them. */
export const useSeasons = (externalId?: number) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...REQUESTS_KEY, 'Series', user?.Id, externalId ],
        queryFn: () => request<SeriesSeasons>(api!, 'GET', `Requests/Series/${externalId}`),
        enabled: !!api && !!user && !!externalId
    });
};

/** What a film is about. Lists only keep its title and poster. */
export const useFilm = (externalId?: number) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...REQUESTS_KEY, 'Movie', user?.Id, externalId ],
        queryFn: () => request<MediaTitle>(api!, 'GET', `Requests/Movie/${externalId}`),
        staleTime: 5 * 60 * 1000,
        enabled: !!api && !!user && !!externalId
    });
};

/** What helps to decide whether to watch it. */
export const useAbout = (kind: MediaKind, externalId: number) => {
    const { api, user } = useApi();
    const language = globalize.getCurrentLocale() ?? 'en';
    return useQuery({
        queryKey: [ ...REQUESTS_KEY, 'About', user?.Id, kind, externalId, language ],
        queryFn: () => request<MediaAbout>(api!, 'GET', `Requests/About?${new URLSearchParams({ kind, externalId: String(externalId), language })}`),
        staleTime: 60 * 60 * 1000,
        retry: false,
        enabled: !!api && !!user
    });
};

const getQualities = (api: Api, kind: MediaKind, externalId: number) => request<QualityOffer>(api, 'GET', `Requests/Qualities?kind=${kind}&externalId=${externalId}`);

/** The qualities to choose from for a title, how big they are and how quickly they come. */
export const useQualities = (kind: MediaKind, externalId: number) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...REQUESTS_KEY, 'Qualities', user?.Id, kind, externalId ],
        queryFn: () => getQualities(api!, kind, externalId),
        staleTime: 60 * 1000,
        enabled: !!api && !!user
    });
};

/** Whether a film that is here can be had sharper. For pages that are not React. */
export const canGetBetter = async (api: Api, externalId: number) => {
    const { Qualities, Current, CanChange } = await getQualities(api, 'Movie', externalId);
    return CanChange && Qualities.some(i => isBetter(i.Quality, Current));
};

export const useRequestSettings = (isEnabled: boolean) => {
    const { api } = useApi();
    return useQuery({
        queryKey: [ ...REQUESTS_KEY, 'Settings' ],
        queryFn: () => request<RequestSettings>(api!, 'GET', 'Requests/Settings'),
        enabled: !!api && isEnabled
    });
};

const change = async <T = void>(api: Api, method: 'POST' | 'DELETE', path: string, data?: unknown) => {
    try {
        return await request<T>(api, method, path, data);
    } finally {
        // Also when it failed, because somebody else may have answered in the meantime
        await refreshRequests();
    }
};

export interface AskOptions {
    seasons?: number[]
    wantsNewEpisodes?: boolean
    isHidden?: boolean
    /** The usual one when nobody chose. */
    quality?: MediaQuality
    /** The languages that come with it, the usual ones when nobody was asked. */
    subtitles?: string[]
}

export const askFor = async (api: Api, kind: MediaKind, externalId: number, { seasons = [], wantsNewEpisodes = false, isHidden = false, quality, subtitles }: AskOptions = {}) => (
    (await change<{ Outcome: AskOutcome }>(api, 'POST', 'Requests', { Kind: kind, ExternalId: externalId, Seasons: seasons, WantsNewEpisodes: wantsNewEpisodes, IsHidden: isHidden, Quality: quality ?? null, SubtitleLanguages: subtitles ?? null })).Outcome
);

/** Has it come in another quality, for everybody who waits for it. */
export const changeQuality = async (api: Api, kind: MediaKind, externalId: number, quality: MediaQuality) => (
    (await change<{ Outcome: AskOutcome }>(api, 'POST', 'Requests/Quality', { Kind: kind, ExternalId: externalId, Quality: quality })).Outcome
);

export const approveRequest = async (api: Api, id: string) => (await change<{ Outcome: AskOutcome }>(api, 'POST', `Requests/${id}/Approve`)).Outcome;

export const retryRequest = async (api: Api, id: string) => (await change<{ Outcome: AskOutcome }>(api, 'POST', `Requests/${id}/Retry`)).Outcome;

/** Says no to everybody who asked for the same, and stops the download. */
export const declineRequest = (api: Api, id: string, reason?: string, deleteFiles = false) => (
    change(api, 'POST', `Requests/${id}/Decline`, { Reason: reason?.trim() || null, DeleteFiles: deleteFiles })
);

export const removeRequest = (api: Api, id: string, deleteFiles = false) => change(api, 'DELETE', `Requests/${id}${deleteFiles ? '?deleteFiles=true' : ''}`);

export const stopRequest = (api: Api, { Id }: MediaRequest, { isForEverybody, reason, deleteFiles }: StopAnswer) => (
    isForEverybody ? declineRequest(api, Id, reason, deleteFiles) : removeRequest(api, Id, deleteFiles)
);

/** Whether friends see that this user waits for it. */
export const hideRequest = (api: Api, id: string, isHidden: boolean) => change(api, 'POST', `Requests/${id}/Hidden?isHidden=${isHidden}`);

export const markRequestsSeen = (api: Api) => request<void>(api, 'POST', 'Requests/Seen');

export const saveRequestSettings = (api: Api, { NeedsApproval, KeepFreeGigabytes, Qualities, UsualQuality }: Omit<RequestSettings, 'Disks' | 'Sizes'>) => (
    change(api, 'POST', 'Requests/Settings', { NeedsApproval, KeepFreeGigabytes, Qualities, UsualQuality })
);
