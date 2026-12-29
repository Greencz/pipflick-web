import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { refreshRequests } from 'apps/modern/features/requests/api';
import { SUBTITLE_LANGUAGES_KEY } from 'apps/modern/features/subtitles/api';
import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import type { AppCheck, AppHealth, AppKind, ConnectedApp, ConnectedApps, SetupStep, SubtitleSetup } from './types';

const KEY = [ 'ConnectedApps' ];

/** The setup goes on from other devices, and what worked a minute ago says nothing about now. */
const ALWAYS_FRESH = { staleTime: 0, meta: { isNotKept: true } };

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
        ...ALWAYS_FRESH,
        enabled: !!api
    });
};

/** Whether a saved app answers, is set up, and sees the same files. Asks again every time somebody looks. */
export const useAppHealth = (kind: AppKind, isEnabled = true) => {
    const { api } = useApi();
    return useQuery({
        queryKey: [ ...KEY, 'Health', kind ],
        queryFn: () => request<AppHealth>(api!, 'GET', `/${kind}/Health`),
        ...ALWAYS_FRESH,
        retry: false,
        enabled: !!api && isEnabled
    });
};

export const checkApp = (api: Api, kind: AppKind, app: Partial<ConnectedApp>) => request<AppCheck>(api, 'POST', `/${kind}/Check`, app);

export const useSubtitleSetup = () => {
    const { api } = useApi();
    return useQuery({
        queryKey: [ ...KEY, 'Subtitles' ],
        queryFn: () => request<SubtitleSetup>(api!, 'GET', '/Bazarr/Subtitles'),
        ...ALWAYS_FRESH,
        retry: false,
        enabled: !!api
    });
};

/** Sets Bazarr up for these languages, which takes a moment with a big library. */
export const saveSubtitleSetup = async (api: Api, { Languages, IsMachineTranslated }: Omit<SubtitleSetup, 'HasSources'>) => {
    await request<void>(api, 'POST', '/Bazarr/Subtitles', { Languages, IsMachineTranslated });
    await queryClient.invalidateQueries({ queryKey: KEY });
};

/** Changes one app and leaves the others as they are. Returns how it is saved, with the whole address. */
export const saveApp = async (api: Api, kind: AppKind, changes: Partial<ConnectedApp>) => {
    const saved = await request<ConnectedApps>(api, 'GET');
    await request<void>(api, 'POST', '', { ...saved, [kind]: { ...saved[kind], ...changes } });
    // Whether anybody can ask for films hangs on this too
    refreshRequests().catch(console.error);
    queryClient.invalidateQueries({ queryKey: [ ...KEY, 'Health' ] }).catch(console.error);
    queryClient.invalidateQueries({ queryKey: SUBTITLE_LANGUAGES_KEY }).catch(console.error);
    await queryClient.invalidateQueries({ queryKey: KEY, exact: true });
    return queryClient.getQueryData<ConnectedApps>(KEY)?.[kind];
};

/** So that the setup goes on in the same place, also on another device. */
export const saveSetupStep = async (api: Api, step: SetupStep | 'Done') => {
    await request<void>(api, 'POST', `/SetupStep?step=${step}`);
    queryClient.setQueryData<ConnectedApps>(KEY, saved => saved && { ...saved, SetupStep: step });
};
