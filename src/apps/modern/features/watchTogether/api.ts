import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import type { StatusReport } from './presence';
import type { BehindMode, WatchGroup, WatchPerson } from './types';

const GROUPS_KEY = [ 'WatchTogether', 'Groups' ];

const request = async <T>(api: Api, method: 'GET' | 'POST', path: string, data?: unknown) => {
    const response = await api.axiosInstance.request<T>({
        method,
        url: `${api.basePath}/WatchTogether/${path}`,
        data,
        headers: { Authorization: api.authorizationHeader }
    });
    return response.data;
};

export const refreshGroups = () => queryClient.invalidateQueries({ queryKey: GROUPS_KEY });

export const createGroup = (api: Api, userIds: string[]) => request<WatchGroup>(api, 'POST', 'Groups', { UserIds: userIds });

export const inviteToGroup = (api: Api, groupId: string, userIds: string[]) => (
    request<void>(api, 'POST', `Groups/${groupId}/Invite`, { UserIds: userIds })
);

export const updateGroup = (api: Api, groupId: string, name: string | null, behindMode: BehindMode) => (
    request<void>(api, 'POST', `Groups/${groupId}`, { Name: name, BehindMode: behindMode })
);

export const connectToGroup = (api: Api, groupId: string, resume: boolean) => (
    request<void>(api, 'POST', `Groups/${groupId}/Connect?resume=${resume}`)
);

export const leaveGroup = (api: Api, groupId: string) => request<void>(api, 'POST', `Groups/${groupId}/Leave`);

export const reportStatus = (api: Api, report: StatusReport) => request<void>(api, 'POST', 'Status', report);

/** The groups and invitations of this user. The server says when to look again. */
export const useWatchGroups = () => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...GROUPS_KEY, user?.Id ],
        queryFn: () => request<WatchGroup[]>(api!, 'GET', 'Groups'),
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
