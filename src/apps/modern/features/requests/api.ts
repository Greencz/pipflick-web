import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { request } from '../social/api';

import type { MediaKind, MediaRequests, MediaSearch, MediaSeasons } from './types';
import { countNews } from './utils';

const REQUESTS_KEY = [ 'Social', 'Requests' ];

export const refreshRequests = () => queryClient.invalidateQueries({ queryKey: REQUESTS_KEY });

/** What was asked for. Looks more often while something is being downloaded. */
export const useRequests = (isWatching = false) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...REQUESTS_KEY, user?.Id ],
        queryFn: () => request<MediaRequests>(api!, 'GET', 'Requests'),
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

const change = async (api: Api, method: 'POST' | 'DELETE', path: string, data?: unknown) => {
    try {
        await request<void>(api, method, path, data);
    } finally {
        // Also when it failed, because somebody else may have answered in the meantime
        await refreshRequests();
    }
};

export const askFor = (api: Api, kind: MediaKind, externalId: number, seasons: MediaSeasons) => (
    change(api, 'POST', 'Requests', { Kind: kind, ExternalId: externalId, Seasons: seasons })
);

export const approveRequest = (api: Api, id: string) => change(api, 'POST', `Requests/${id}/Approve`);

export const declineRequest = (api: Api, id: string) => change(api, 'POST', `Requests/${id}/Decline`);

export const removeRequest = (api: Api, id: string) => change(api, 'DELETE', `Requests/${id}`);

export const markRequestsSeen = (api: Api) => request<void>(api, 'POST', 'Requests/Seen');
