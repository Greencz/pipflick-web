import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { useApi } from 'hooks/useApi';
import { ServerConnections } from 'lib/jellyfin-apiclient';

import { request } from '../social/api';

import { askPhone, isInApp, isInTvApp } from './phone';

/** The Android app that this server gives to people. */
export interface OfferedApp {
    Version: string
    Package: string
    Size: number
}

const APP_KEY = [ 'Phone', 'App' ];
const STATE_KEY = [ 'Phone', 'State' ];
const LOOK_AGAIN = 800;
/** Only true while the app runs: a kept answer would offer an update again that has just been installed. */
export const FROM_THE_PHONE = { staleTime: 0, meta: { isNotKept: true } };

/** The server of this page, also before anybody signs in. */
export const useServerApi = () => {
    const { api } = useApi();
    const client = api ? undefined : ServerConnections.currentApiClient();
    return api ?? (client && ServerConnections.getApi(client.serverId()));
};

/** Null where the server has none. Not asked for inside the app, which knows more. */
export const useOfferedApp = (isWanted = true) => {
    const api = useServerApi();
    return useQuery({
        queryKey: APP_KEY,
        queryFn: async () => {
            try {
                return await request<OfferedApp>(api!, 'GET', 'PhoneApp');
            } catch (err) {
                if (isAxiosError(err) && err.response?.status === 404) return null;
                throw err;
            }
        },
        staleTime: 10 * 60 * 1000,
        enabled: !!api && isWanted && !isInApp() && !isInTvApp()
    });
};

/** What the app says about itself. Often, while it loads a newer version. */
export const useAppState = () => useQuery({
    queryKey: STATE_KEY,
    queryFn: () => askPhone('appState'),
    ...FROM_THE_PHONE,
    refetchInterval: ({ state }) => (state.data?.step === 'loading' || state.data?.step === 'installing' ? LOOK_AGAIN : false),
    refetchOnWindowFocus: 'always',
    enabled: isInApp() || isInTvApp()
});
