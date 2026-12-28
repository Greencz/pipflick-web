import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { request } from '../social/api';

import type { AskOutcome, MediaKind, MediaRequests, MediaSearch, RequestSettings, SeriesSeasons } from './types';
import { countNews } from './utils';

const REQUESTS_KEY = [ 'Social', 'Requests' ];

export const refreshRequests = () => queryClient.invalidateQueries({ queryKey: REQUESTS_KEY });

const getRequestsQuery = (api: Api, userId: string) => ({
    queryKey: [ ...REQUESTS_KEY, userId ],
    queryFn: () => request<MediaRequests>(api, 'GET', 'Requests')
});

/** Whether the server has something to download with. For pages that are not React. */
export const canAskHere = async (api: Api, userId: string) => (
    (await queryClient.fetchQuery({ ...getRequestsQuery(api, userId), staleTime: 60 * 1000 })).IsAvailable
);

/** What was asked for. Looks more often while something is being downloaded. */
export const useRequests = (isWatching = false) => {
    const { api, user } = useApi();
    return useQuery({
        ...getRequestsQuery(api!, user?.Id ?? ''),
        refetchInterval: query => (isWatching && query.state.data?.Items.some(i => i.State === 'OnItsWay') ? 10 : 60) * 1000,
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
        enabled: !!api && !!user && term.length > 1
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

export const askFor = async (api: Api, kind: MediaKind, externalId: number, seasons: number[] = [], wantsNewEpisodes = false) => (
    (await change<{ Outcome: AskOutcome }>(api, 'POST', 'Requests', { Kind: kind, ExternalId: externalId, Seasons: seasons, WantsNewEpisodes: wantsNewEpisodes })).Outcome
);

export const approveRequest = async (api: Api, id: string) => (await change<{ Outcome: AskOutcome }>(api, 'POST', `Requests/${id}/Approve`)).Outcome;

export const retryRequest = async (api: Api, id: string) => (await change<{ Outcome: AskOutcome }>(api, 'POST', `Requests/${id}/Retry`)).Outcome;

/** Says no to everybody who asked for the same, and stops the download. */
export const declineRequest = (api: Api, id: string, reason?: string, deleteFiles = false) => (
    change(api, 'POST', `Requests/${id}/Decline`, { Reason: reason?.trim() || null, DeleteFiles: deleteFiles })
);

export const removeRequest = (api: Api, id: string, deleteFiles = false) => change(api, 'DELETE', `Requests/${id}${deleteFiles ? '?deleteFiles=true' : ''}`);

export const markRequestsSeen = (api: Api) => request<void>(api, 'POST', 'Requests/Seen');

export const saveRequestSettings = (api: Api, needsApproval: boolean, keepFreeGigabytes: number) => (
    change(api, 'POST', 'Requests/Settings', { NeedsApproval: needsApproval, KeepFreeGigabytes: keepFreeGigabytes })
);
