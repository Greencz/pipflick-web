import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';
import { tabName } from 'utils/tab';

import type { CheckedLink, WatchLink } from './links/types';
import type { StatusReport } from './presence';
import type { BehindMode, WatchGroup, WatchMessage, WatchPerson } from './types';
import { mergeMessages } from './utils';

export const GROUPS_KEY = [ 'WatchTogether', 'Groups' ];

export const request = async <T>(api: Api, method: 'GET' | 'POST' | 'DELETE', path: string, data?: unknown) => {
    const response = await api.axiosInstance.request<T>({
        method,
        url: `${api.basePath}/WatchTogether/${path}`,
        data,
        headers: { Authorization: api.authorizationHeader }
    });
    return response.data;
};

export const refreshGroups = () => queryClient.invalidateQueries({ queryKey: GROUPS_KEY });

/** The groups as they are on the server right now. */
export const loadGroups = async (userId: string) => {
    await refreshGroups();
    return queryClient.getQueryData<WatchGroup[]>([ ...GROUPS_KEY, userId ]) ?? [];
};

export const createGroup = (api: Api, userIds: string[]) => request<WatchGroup>(api, 'POST', 'Groups', { UserIds: userIds });

export const inviteToGroup = (api: Api, groupId: string, userIds: string[]) => (
    request<void>(api, 'POST', `Groups/${groupId}/Invite`, { UserIds: userIds })
);

export const updateGroup = (api: Api, groupId: string, name: string | null, behindMode: BehindMode) => (
    request<void>(api, 'POST', `Groups/${groupId}`, { Name: name, BehindMode: behindMode })
);

export const connectToGroup = (api: Api, groupId: string, resume: boolean) => (
    request<void>(api, 'POST', `Groups/${groupId}/Connect?resume=${resume}&tab=${tabName}`)
);

/** Whether another tab of this browser is watching with a group right now. */
export const isWatchedInAnotherTab = (api: Api) => request<boolean>(api, 'GET', `AnotherTab?tab=${tabName}`);

export const leaveGroup = (api: Api, groupId: string) => request<void>(api, 'POST', `Groups/${groupId}/Leave`);

export const reportStatus = (api: Api, report: StatusReport) => request<void>(api, 'POST', 'Status', report);

/** Addresses from the internet that stand in the queue of a group. */
export const getLinks = (api: Api, groupId: string) => request<WatchLink[]>(api, 'GET', `Groups/${groupId}/Links`);

/** The server only keeps the address, it never opens it. */
export const addLink = (api: Api, groupId: string, { url, kind, title, runTimeTicks }: CheckedLink) => (
    request<WatchLink>(api, 'POST', `Groups/${groupId}/Links`, { Url: url, Kind: kind, Title: title, RunTimeTicks: runTimeTicks })
);

export const setLinkRunTime = (api: Api, groupId: string, linkId: string, runTimeTicks: number) => (
    request<void>(api, 'POST', `Groups/${groupId}/Links/${linkId}`, { RunTimeTicks: runTimeTicks })
);

/** How many messages to load at once. */
export const MESSAGES_PAGE = 50;

const getMessagesKey = (groupId?: string) => [ 'WatchTogether', 'Messages', groupId ];

/** Puts messages into the chat that is already loaded. */
export const addMessages = (groupId: string, messages: WatchMessage[]) => {
    queryClient.setQueryData<WatchMessage[]>(getMessagesKey(groupId), old => old && mergeMessages(old, messages));
};

export const sendMessage = async (api: Api, groupId: string, text: string) => {
    addMessages(groupId, [ await request<WatchMessage>(api, 'POST', `Groups/${groupId}/Messages`, { Text: text }) ]);
};

/** Returns whether there may be even older ones. */
export const loadOlderMessages = async (api: Api, groupId: string, beforeId: number) => {
    const messages = await request<WatchMessage[]>(api, 'GET', `Groups/${groupId}/Messages?beforeId=${beforeId}&limit=${MESSAGES_PAGE}`);
    addMessages(groupId, messages);
    return messages.length === MESSAGES_PAGE;
};

/** The chat of a group, oldest message first. New ones come in through the socket. */
export const useWatchMessages = (groupId?: string) => {
    const { api } = useApi();
    return useQuery({
        queryKey: getMessagesKey(groupId),
        queryFn: () => request<WatchMessage[]>(api!, 'GET', `Groups/${groupId}/Messages?limit=${MESSAGES_PAGE}`),
        structuralSharing: (old, latest) => mergeMessages(old as WatchMessage[] | undefined ?? [], latest as WatchMessage[]),
        // After a lost connection some may be missing
        refetchInterval: 60 * 1000,
        gcTime: 0,
        enabled: !!api && !!groupId
    });
};

export const fetchGroups = (api: Api) => request<WatchGroup[]>(api, 'GET', 'Groups');

/** The groups and invitations of this user. The server says when to look again. */
export const useWatchGroups = () => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...GROUPS_KEY, user?.Id ],
        queryFn: () => fetchGroups(api!),
        refetchInterval: 60 * 1000,
        enabled: !!api && !!user
    });
};

export const useWatchPeople = (enabled: boolean) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'WatchTogether', 'People', user?.Id ],
        queryFn: () => request<WatchPerson[]>(api!, 'GET', 'People'),
        staleTime: 0,
        enabled: enabled && !!api && !!user
    });
};
