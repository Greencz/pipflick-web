import type { Api } from '@jellyfin/sdk/lib/api';
import type { ApiClient } from 'jellyfin-apiclient';

import { playbackManager } from 'components/playback/playbackmanager';
import { pluginManager } from 'components/pluginManager';
import { PluginType } from 'constants/pluginType';
import Events, { type Event } from 'utils/events';

import { connectToGroup, refreshGroups } from './api';
import type { WatchItem } from './types';

/** Survives a refresh of this tab, but not closing it. */
const STORAGE_KEY = 'watchTogetherGroup';
const CONNECT_TIMEOUT = 5000;
const CONNECT_ATTEMPTS = 3;
const SOCKET_TIMEOUT = 15000;
/** How long to keep trying to go back after the server or the connection was gone. */
const RECONNECT_TIMEOUT = 5 * 60 * 1000;
const RECONNECT_DELAY = 2000;
/** A player that stops this soon after the connection dropped was not closed by anybody. */
const LOST_DELAY = 20000;
/** How long the player may be gone before it counts as closed, and not as moving on to the next film. */
const CLOSED_DELAY = 1500;

interface State {
    /** The group this device is watching with. */
    connectedId?: string
    isConnecting: boolean
    /** The browser wants a click before it plays anything, so ask for one. */
    needsClickId?: string
    isPanelOpen: boolean
    /** What to watch, when the panel was opened from its page. */
    item?: WatchItem
    /** The group the panel starts with. */
    panelGroupId?: string
}

const sleep = (ms: number) => new Promise(resolve => {
    setTimeout(resolve, ms);
});

/** Checks ten times a second. Returns whether it happened in time. */
const waitUntil = async (condition: () => boolean, timeout: number) => {
    const end = Date.now() + timeout;
    while (!condition()) {
        if (Date.now() > end) return false;
        await sleep(100);
    }
    return true;
};

const getSyncPlay = () => pluginManager.firstOfType(PluginType.SyncPlay)?.instance;

/** The film that is open on this device, and where it is. */
const getPlayingItem = (): WatchItem | undefined => {
    const player = playbackManager.getCurrentPlayer();
    if (!player || !playbackManager.isPlayingVideo(player)) return undefined;
    const item = playbackManager.currentItem(player);
    if (!item?.Id || !item.ServerId) return undefined;
    return {
        id: item.Id,
        name: item.SeriesName || item.Name || '',
        serverId: item.ServerId,
        startPositionTicks: Math.round(playbackManager.getCurrentTicks(player))
    };
};

/** Browsers block sound until somebody clicked on the page, which includes every page that was just refreshed. */
const canPlayWithoutClick = async () => {
    const audio = document.createElement('audio');
    audio.src = 'assets/audio/silence.mp3';
    try {
        await audio.play();
        return true;
    } catch {
        return false;
    } finally {
        audio.pause();
    }
};

/** Connects this device to a group, and keeps it connected until the player is closed. */
class WatchTogether {
    /** A refresh goes back to its group, so it is connecting from the first moment. */
    private state: State = { isConnecting: !!sessionStorage.getItem(STORAGE_KEY), isPanelOpen: false };
    private readonly listeners = new Set<() => void>();
    private api?: Api;
    private apiClient?: ApiClient;
    private wasSocketOpen = false;
    private socketLostAt = 0;
    private isReconnecting = false;
    private closedTimer?: ReturnType<typeof setTimeout>;
    private attempt = 0;

    /** Groups this device stopped watching with. They ask before they open again. */
    readonly steppedAway = new Set<string>();

    getState = () => this.state;

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    private setState(changes: Partial<State>) {
        this.state = { ...this.state, ...changes };
        this.listeners.forEach(listener => {
            listener();
        });
    }

    /** Starts keeping the connection. Returns how to stop. */
    start(api: Api, apiClient: ApiClient) {
        this.api = api;
        this.apiClient = apiClient;
        this.wasSocketOpen = this.isSocketOpen();

        const manager = getSyncPlay()?.Manager;
        const onEnabled = (_e: Event, isEnabled: boolean) => {
            this.setState({ connectedId: isEnabled ? manager?.getGroupInfo()?.GroupId : undefined });
            // Nobody left on this device, so the server forgot it
            if (!isEnabled && !this.state.isConnecting) void this.reconnect();
        };
        const onPlaybackStop = (_e: Event, info?: { nextMediaType?: string }) => {
            clearTimeout(this.closedTimer);
            this.closedTimer = undefined;
            if (!this.state.connectedId || info?.nextMediaType) return;
            this.closedTimer = setTimeout(() => this.onPlayerClosed(), CLOSED_DELAY);
        };
        const socketTimer = setInterval(() => this.checkSocket(), 1000);

        if (manager) Events.on(manager, 'enabled', onEnabled);
        Events.on(playbackManager, 'playbackstop', onPlaybackStop);
        void this.restore();

        return () => {
            clearInterval(socketTimer);
            // The dashboard opened before it was sure that the player is closed, and nobody would look again
            if (this.closedTimer) this.onPlayerClosed();
            if (manager) Events.off(manager, 'enabled', onEnabled);
            Events.off(playbackManager, 'playbackstop', onPlaybackStop);
        };
    }

    /** Without a film, it is about the one that plays here alone. */
    openPanel(item?: WatchItem, groupId?: string) {
        this.setState({ isPanelOpen: true, panelGroupId: groupId, item: item ?? (this.state.connectedId ? undefined : getPlayingItem()) });
    }

    closePanel = () => {
        this.setState({ isPanelOpen: false, item: undefined, panelGroupId: undefined });
    };

    /** Opens a group by itself. Asks for a click when the browser would keep the film silent. */
    async open(groupId: string) {
        this.setState({ isConnecting: true });
        if (await canPlayWithoutClick()) {
            await this.connect(groupId);
        } else {
            this.setState({ needsClickId: groupId, isConnecting: false });
        }
    }

    dismissClick = () => {
        sessionStorage.removeItem(STORAGE_KEY);
        if (this.state.needsClickId) this.steppedAway.add(this.state.needsClickId);
        this.setState({ needsClickId: undefined });
    };

    /** Watches with a group on this device: what it is watching, or something new. */
    async connect(groupId: string, item?: WatchItem) {
        const manager = getSyncPlay()?.Manager;
        if (!this.api || !this.apiClient || !manager) throw new Error('Not signed in');

        // It went on playing while the people were chosen
        const playing = getPlayingItem();
        const startPositionTicks = playing && playing.id === item?.id ? playing.startPositionTicks : item?.startPositionTicks;
        const attempt = ++this.attempt;
        this.steppedAway.delete(groupId);
        this.setState({ needsClickId: undefined, isConnecting: true });
        sessionStorage.setItem(STORAGE_KEY, groupId);
        try {
            await this.waitForSocket();
            // The film that plays alone would otherwise keep playing below the shared one
            if (manager.isSyncPlayEnabled()) manager.disableSyncPlay(false);

            for (let i = 0; i < CONNECT_ATTEMPTS && !manager.isSyncPlayEnabled(); i++) {
                await connectToGroup(this.api, groupId, !item);
                await waitUntil(() => manager.isSyncPlayEnabled(), CONNECT_TIMEOUT);
                if (attempt !== this.attempt) return;
            }
            if (!manager.isSyncPlayEnabled()) throw new Error('No answer from the group');

            if (item) {
                await playbackManager.play({
                    ids: [ item.id ],
                    serverId: item.serverId,
                    startPositionTicks
                });
            }
        } catch (err) {
            if (attempt === this.attempt && !this.isReconnecting) sessionStorage.removeItem(STORAGE_KEY);
            throw err;
        } finally {
            if (attempt === this.attempt) this.setState({ isConnecting: false });
            void refreshGroups();
        }
    }

    /** Stops watching with the group on this device. The others go on, and the group stays. */
    disconnect() {
        const groupId = this.state.connectedId;
        this.attempt++;
        sessionStorage.removeItem(STORAGE_KEY);
        if (!groupId) return;

        this.steppedAway.add(groupId);
        void this.apiClient?.leaveSyncPlayGroup();
        getSyncPlay()?.Manager.disableSyncPlay(false);
    }

    private async restore() {
        const groupId = sessionStorage.getItem(STORAGE_KEY);
        if (!groupId || this.state.connectedId) return;
        try {
            await this.open(groupId);
        } catch (err) {
            console.warn('[WatchTogether] could not go back to the group', err);
        }
    }

    private onPlayerClosed() {
        clearTimeout(this.closedTimer);
        this.closedTimer = undefined;
        const syncPlay = getSyncPlay();
        if (syncPlay?.Manager.isPlaybackActive() || syncPlay?.Manager.getQueueCore().isStarting) return;
        if (!this.isSocketOpen() || Date.now() - this.socketLostAt < LOST_DELAY) {
            void this.reconnect();
            return;
        }
        this.disconnect();
    }

    /** The server forgets a device when its connection drops, so say hello again. */
    private checkSocket() {
        const isOpen = this.isSocketOpen();
        const wasOpen = this.wasSocketOpen;
        this.wasSocketOpen = isOpen;
        if (wasOpen && !isOpen) this.socketLostAt = Date.now();
        if (!wasOpen && isOpen && !this.state.isConnecting) void this.reconnect();
    }

    /** Goes back to the group this device was in, for as long as nobody closed it here. */
    private async reconnect() {
        if (this.isReconnecting || this.state.needsClickId) return;

        this.isReconnecting = true;
        const end = Date.now() + RECONNECT_TIMEOUT;
        try {
            for (;;) {
                const groupId = sessionStorage.getItem(STORAGE_KEY);
                if (!groupId) return;
                try {
                    await this.connect(groupId);
                    return;
                } catch (err) {
                    const status = (err as { response?: { status?: number } }).response?.status;
                    const isGone = status === 401 || status === 403 || status === 404;
                    if (isGone || Date.now() > end) {
                        console.warn('[WatchTogether] could not reconnect', err);
                        sessionStorage.removeItem(STORAGE_KEY);
                        return;
                    }
                }
                await sleep(RECONNECT_DELAY);
            }
        } finally {
            this.isReconnecting = false;
        }
    }

    /** The legacy client only knows about its own socket, which is not in use any more. */
    private isSocketOpen() {
        return this.api?.['webSocket']?.socketStatus === WebSocket.OPEN;
    }

    private async waitForSocket() {
        if (!await waitUntil(() => this.isSocketOpen(), SOCKET_TIMEOUT)) {
            throw new Error('No connection to the server');
        }
    }
}

export const watchTogether = new WatchTogether();
