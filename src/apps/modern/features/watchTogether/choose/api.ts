import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { GROUPS_KEY, refreshGroups, request } from '../api';
import { LinkError } from '../links/types';
import { setVote } from './rules';
import type { NewPick, WatchPick, WatchSuggestion } from './types';

// Whatever changes in a group makes everything below this key look again
const getKey = (groupId: string) => [ ...GROUPS_KEY, 'Suggestions', groupId ];

const getStatus = (err: unknown) => (err as { response?: { status?: number } }).response?.status;

export const fetchSuggestions = (api: Api, groupId: string) => request<WatchSuggestion[]>(api, 'GET', `Groups/${groupId}/Suggestions`);

export const useSuggestions = (groupId: string) => {
    const { api } = useApi();
    return useQuery({
        queryKey: getKey(groupId),
        queryFn: () => fetchSuggestions(api!, groupId),
        staleTime: 0,
        refetchInterval: 60 * 1000,
        enabled: !!api
    });
};

export const toPickRequest = (pick: NewPick) => {
    if ('itemId' in pick) return { ItemId: pick.itemId };
    const { url, kind, title, runTimeTicks } = pick.link;
    return { Link: { Url: url, Kind: kind, Title: title, RunTimeTicks: runTimeTicks } };
};

export const suggest = async (api: Api, groupId: string, pick: NewPick) => {
    try {
        await request<void>(api, 'POST', `Groups/${groupId}/Suggestions`, toPickRequest(pick));
    } catch (err) {
        // The form knows how to say these
        const status = getStatus(err);
        if (status === 422) throw new LinkError('NotForEverybody');
        if (status === 409) throw new LinkError('TooMany');
        throw err;
    }
    await refreshGroups();
};

export const takeBack = async (api: Api, groupId: string, suggestionId: string) => {
    await request<void>(api, 'DELETE', `Groups/${groupId}/Suggestions/${suggestionId}`);
    await refreshGroups();
};

/** Shows it at once, and takes it back when the server does not answer. */
export const vote = async (api: Api, groupId: string, suggestionId: string, userId: string, isWanted: boolean) => {
    const key = getKey(groupId);
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData<WatchSuggestion[]>(key, old => old && setVote(old, suggestionId, userId, isWanted));
    try {
        await request<void>(api, 'POST', `Groups/${groupId}/Suggestions/${suggestionId}/Vote`, { IsWanted: isWanted });
    } finally {
        await refreshGroups();
    }
};

/** Returns nothing when something else leads by now. */
export const decide = async (api: Api, groupId: string, leadingIds: string[]) => {
    try {
        return await request<WatchPick>(api, 'POST', `Groups/${groupId}/Suggestions/Decide`, { LeadingIds: leadingIds });
    } catch (err) {
        if (getStatus(err) !== 409) throw err;
        await refreshGroups();
        return undefined;
    }
};

/** The others only see what plays, so with isNext the server tells them what comes after it. */
export const finish = (api: Api, groupId: string, isNext: boolean) => request<void>(api, 'POST', `Groups/${groupId}/Suggestions/Finish?isNext=${isNext}`);

/** Those of the titles that everybody in the group may watch. */
export const useWatchable = (groupId: string, itemIds: string[]) => {
    const { api } = useApi();
    return useQuery({
        queryKey: [ ...GROUPS_KEY, 'Watchable', groupId, itemIds ],
        queryFn: () => request<string[]>(api!, 'POST', `Groups/${groupId}/Watchable`, itemIds),
        staleTime: 60 * 1000,
        enabled: !!api && itemIds.length > 0
    });
};
