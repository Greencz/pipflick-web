import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { GROUPS_KEY, request } from '../api';
import type { WatchGroup } from '../types';

import type { InvitationPreview, InvitationProblem, NewInvitation, WatchInvitation } from './types';

/** The invitations of a group that still work. They are looked up again together with the groups. */
export const useInvitations = (groupId: string, enabled: boolean) => {
    const { api } = useApi();
    return useQuery({
        queryKey: [ ...GROUPS_KEY, 'Invitations', groupId ],
        queryFn: () => request<WatchInvitation[]>(api!, 'GET', `Groups/${groupId}/Invitations`),
        staleTime: 0,
        gcTime: 0,
        // Their day can be over while they are on the screen
        refetchInterval: 60 * 1000,
        enabled: enabled && !!api
    });
};

export const createInvitation = (api: Api, groupId: string) => request<NewInvitation>(api, 'POST', `Groups/${groupId}/Invitations`);

export const removeInvitation = (api: Api, groupId: string, id: string) => request<void>(api, 'DELETE', `Groups/${groupId}/Invitations/${id}`);

// These two carry a code. It stays out of addresses, and out of the queries, because the browser saves those
export const openInvitation = (api: Api, code: string) => request<InvitationPreview>(api, 'POST', 'Invitations/Open', { Code: code });

export const joinInvitation = (api: Api, code: string) => request<WatchGroup>(api, 'POST', 'Invitations/Join', { Code: code });

export const getStatus = (err: unknown) => (err as { response?: { status?: number } } | undefined)?.response?.status;

export const getInvitationProblem = (err: unknown): InvitationProblem => {
    switch (getStatus(err)) {
        case 400:
        case 404: return 'NotValid';
        case 403: return 'NotAllowed';
        case 409: return 'NoAccess';
        case 429: return 'TooManyTries';
        default: return 'NoAnswer';
    }
};
