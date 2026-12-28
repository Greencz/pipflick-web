import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

export const APP_KINDS = [ 'Radarr', 'Sonarr', 'Bazarr' ] as const;
export type AppKind = typeof APP_KINDS[number];

export interface ConnectedApp {
    Url: string
    /** Only for sending a new one, the server never hands out the saved key. */
    ApiKey?: string
    HasApiKey: boolean
    QualityProfileId?: number | null
    RootFolder?: string | null
}

export type ConnectedApps = Record<AppKind, ConnectedApp>;

export interface AppCheck {
    State: 'Connected' | 'NotSet' | 'Unreachable' | 'WrongKey' | 'WrongApp' | 'Error'
    Version?: string | null
    QualityProfiles?: { Id: number, Name: string }[] | null
    RootFolders?: string[] | null
}

const KEY = [ 'ConnectedApps' ];

const request = async <T>(api: Api, method: 'GET' | 'POST', path = '', data?: unknown) => {
    const response = await api.axiosInstance.request<T>({
        method,
        url: `${api.basePath}/ConnectedApps${path}`,
        data,
        headers: { Authorization: api.authorizationHeader }
    });
    return response.data;
};

export const useConnectedApps = () => {
    const { api } = useApi();
    return useQuery({
        queryKey: KEY,
        queryFn: () => request<ConnectedApps>(api!, 'GET'),
        enabled: !!api
    });
};

export const checkApp = (api: Api, kind: AppKind, app: Partial<ConnectedApp>) => request<AppCheck>(api, 'POST', `/${kind}/Check`, app);

/** Changes one app and leaves the others as they are. */
export const saveApp = async (api: Api, kind: AppKind, changes: Partial<ConnectedApp>) => {
    const saved = await request<ConnectedApps>(api, 'GET');
    await request<void>(api, 'POST', '', { ...saved, [kind]: { ...saved[kind], ...changes } });
    await queryClient.invalidateQueries({ queryKey: KEY });
};
