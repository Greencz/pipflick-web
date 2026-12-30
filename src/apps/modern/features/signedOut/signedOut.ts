import { getUserApi } from '@jellyfin/sdk/lib/utils/api/user-api';

import { ServerConnections } from 'lib/jellyfin-apiclient';
import events from 'utils/events';
import { queryClient } from 'utils/query/queryClient';

const HTTP_UNAUTHORIZED = 401;

/** The status of a refused request, wherever the error came from. */
export const getStatus = (error: unknown): number | undefined => {
    const refused = error as { response?: { status?: number }, status?: number } | null | undefined;
    return refused?.response?.status ?? refused?.status;
};

/** Asks the server whether it still knows this sign-in. Only a clear no counts, a server that does not answer says nothing. */
const isRefused = async (serverId: string) => {
    try {
        await getUserApi(ServerConnections.getApi(serverId)!).getCurrentUser();
        return false;
    } catch (err) {
        return getStatus(err) === HTTP_UNAUTHORIZED;
    }
};

/**
 * Notices that this sign-in was ended somewhere else: the device was removed, or the password changed.
 * One refused request may have a reason of its own, so the server is asked before anything happens.
 * @returns stops watching
 */
export const watchSignIn = (onSignedOut: () => void) => {
    let isAsking = false;

    const ask = async () => {
        const client = ServerConnections.currentApiClient();
        const token = client?.accessToken();
        if (isAsking || !client || !token) return;

        isAsking = true;
        try {
            // Somebody may have signed in again while the question was on its way
            if (await isRefused(client.serverId()) && client.accessToken() === token) onSignedOut();
        } finally {
            isAsking = false;
        }
    };
    const onStatus = (status?: number) => {
        if (status === HTTP_UNAUTHORIZED) void ask();
    };

    const client = ServerConnections.currentApiClient();
    const onRequestFail = (_e: unknown, info?: { status?: number }) => onStatus(info?.status);
    if (client) events.on(client, 'requestfail', onRequestFail);
    const stopQueries = queryClient.getQueryCache().subscribe(event => {
        if (event.type === 'updated' && event.action.type === 'error') onStatus(getStatus(event.action.error));
    });

    return () => {
        if (client) events.off(client, 'requestfail', onRequestFail);
        stopQueries();
    };
};
