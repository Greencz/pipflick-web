import { playbackManager } from 'components/playback/playbackmanager';
import { ServerConnections } from 'lib/jellyfin-apiclient';

const CREDENTIALS_KEY = 'jellyfin_credentials';

/** Whether the token of this tab is still the one that is saved for its server. */
export const isStillSaved = (saved: string | null, serverId: string, token: string) => {
    try {
        const { Servers: servers = [] } = JSON.parse(saved ?? '{}') as { Servers?: { Id?: string, AccessToken?: string | null }[] };
        return servers.some(server => server.Id === serverId && server.AccessToken === token);
    } catch {
        return false;
    }
};

/** Signing out in one tab ends it for the whole browser, but the others would play on and get no answer to anything. */
const onStorage = ({ key, newValue }: StorageEvent) => {
    if (key !== CREDENTIALS_KEY) return;
    const apiClient = ServerConnections.currentApiClient();
    const token = apiClient?.accessToken();
    if (!apiClient || !token || isStillSaved(newValue, apiClient.serverId(), token)) return;

    if (playbackManager.isPlaying()) playbackManager.stop();
    // Whoever signs in next may be somebody else
    sessionStorage.removeItem('watchTogetherGroup');
    window.location.hash = '#/home';
    window.location.reload();
};

/** Only other tabs cause this event, never this one. */
export const enableSignedOut = () => window.addEventListener('storage', onStorage);
