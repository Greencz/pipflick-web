import type { Api } from '@jellyfin/sdk/lib/api';
import type { ApiClient } from 'jellyfin-apiclient';

import { playbackManager } from 'components/playback/playbackmanager';
import { pluginManager } from 'components/pluginManager';
import { PluginType } from 'constants/pluginType';
import { history } from 'RootAppRouter';
import { finishWriting, quietKeys } from 'scripts/writing';
import Events, { type Event } from 'utils/events';

import { addLink, connectToGroup, getLinks, isWatchedInAnotherTab, refreshGroups, setLinkRunTime } from './api';
import { heldStart } from './heldStart';
import { linkStage, STAGE_PATH } from './links/linkStage';
import { isInvitationPath } from './invitations/address';
import type { CheckedLink } from './links/types';
import { saidNo } from './plan/saidNo';
import type { WatchGroup, WatchItem } from './types';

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
/** A film whose page goes away this soon after it opened was not closed by anybody. */
const TAKEN_DELAY = 800;
const FILM_PATH = '/video';
const TICKS_PER_MS = 10000;

/** Without one, it is the group itself. */
export type PanelPage = 'choose' | 'plan';

interface State {
    /** The group this device is watching with. */
    connectedId?: string
    isConnecting: boolean
    /** The browser wants a click before it plays anything, so ask for one. */
    needsClickId?: string
    /** The group that another tab of this browser took over from this one. */
    movedId?: string
    isPanelOpen: boolean
    /** Counts how often something asked for the panel. Whoever asks while it is open wants to go there too. */
    panelRequest: number
    /** What to watch, when the panel was opened from its page. */
    item?: WatchItem
    /** The group the panel starts with. */
    panelGroupId?: string
    /** What the panel shows of that group. */
    panelPage?: PanelPage
    /** The panel starts with the field for an address. */
    isLinkWanted?: boolean
    /** What another app shared, to begin with. */
    linkText?: string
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
    private state: State = { isConnecting: !!sessionStorage.getItem(STORAGE_KEY), isPanelOpen: false, panelRequest: 0 };
    private readonly listeners = new Set<() => void>();
    private api?: Api;
    private apiClient?: ApiClient;
    private wasSocketOpen = false;
    private socketLostAt = 0;
    private isReconnecting = false;
    private closedTimer?: ReturnType<typeof setTimeout>;
    private attempt = 0;
    /** When the page of the film opened, while it is there. */
    private filmOpenedAt?: number;
    private isFilmTaken = false;
    /** Once is enough. Whoever goes back again means it. */
    private hasReopened = false;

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
            this.closedTimer = setTimeout(() => this.onPlayerClosed(), this.isFilmTaken ? 0 : CLOSED_DELAY);
        };
        const stopListening = history.listen(({ action, location }) => this.onMove(action, location.pathname));
        const socketTimer = setInterval(() => this.checkSocket(), 1000);

        if (manager) {
            Events.on(manager, 'enabled', onEnabled);
            manager.getQueueCore().linkStage = linkStage;
            heldStart.start(manager);
        }
        linkStage.getLinks = async ids => {
            const links = await getLinks(api, manager?.getGroupInfo()?.GroupId);
            return links.filter(link => ids.includes(link.Id));
        };
        linkStage.onLeft = () => this.disconnect();
        linkStage.onRunTime = (link, runTimeTicks) => {
            const groupId = this.state.connectedId;
            if (!groupId) return;
            setLinkRunTime(api, groupId, link.Id, runTimeTicks).catch(err => {
                console.debug('[WatchTogether] could not tell how long it is', err);
            });
        };
        Events.on(playbackManager, 'playbackstop', onPlaybackStop);
        void this.restore();

        return () => {
            clearInterval(socketTimer);
            stopListening();
            // The dashboard opened before it was sure that the player is closed, and nobody would look again
            if (this.closedTimer) this.onPlayerClosed();
            if (manager) Events.off(manager, 'enabled', onEnabled);
            Events.off(playbackManager, 'playbackstop', onPlaybackStop);
        };
    }

    /** Without a film, it is about the one that plays here alone. */
    openPanel(item?: WatchItem, groupId?: string, page?: PanelPage) {
        this.setState({
            isPanelOpen: true,
            panelRequest: this.state.panelRequest + 1,
            isLinkWanted: false,
            panelGroupId: groupId,
            panelPage: page,
            item: item ?? (this.state.connectedId ? undefined : getPlayingItem())
        });
    }

    /** Asks for an address first, and then for the people. */
    openLinkPanel = () => this.openShared();

    /** The same, with what another app shared in the field already. */
    openShared(text?: string) {
        this.setState({ isPanelOpen: true, panelRequest: this.state.panelRequest + 1, isLinkWanted: true, linkText: text, panelGroupId: undefined, panelPage: undefined, item: undefined });
    }

    /** Goes on to the people, with an address that plays. */
    chooseLink(link: CheckedLink) {
        this.setState({ item: this.getLinkItem(link), isLinkWanted: false });
    }

    /** An address as something to watch. */
    getLinkItem(link: CheckedLink): WatchItem {
        return {
            id: '',
            name: link.title,
            serverId: this.apiClient?.serverId() ?? '',
            startPositionTicks: link.startMs * TICKS_PER_MS,
            link
        };
    }

    closePanel = () => {
        this.setState({ isPanelOpen: false, item: undefined, panelGroupId: undefined, panelPage: undefined });
    };

    /** Opens a group by itself, unless another tab has it. Asks for a click when the browser would keep the film silent. */
    async open(groupId: string) {
        this.setState({ isConnecting: true });
        if (await this.isElsewhere()) {
            sessionStorage.removeItem(STORAGE_KEY);
            this.setState({ isConnecting: false });
        } else if (await canPlayWithoutClick()) {
            await this.enter(groupId);
        } else {
            this.setState({ needsClickId: groupId, isConnecting: false });
        }
    }

    dismissMoved = () => {
        this.setState({ movedId: undefined });
    };

    /** Only somebody who presses a button takes the film from another tab. */
    async isElsewhere() {
        try {
            return !!this.api && await isWatchedInAnotherTab(this.api);
        } catch (err) {
            console.debug('[WatchTogether] could not ask about other tabs', err);
            return false;
        }
    }

    dismissClick = () => {
        sessionStorage.removeItem(STORAGE_KEY);
        if (this.state.needsClickId) this.steppedAway.add(this.state.needsClickId);
        this.setState({ needsClickId: undefined });
    };

    /** Somebody wants to watch with a group on this device: what it is watching, or something new. */
    connect(groupId: string, item?: WatchItem) {
        saidNo.forget(groupId);
        finishWriting();
        return this.enter(groupId, item);
    }

    /** The same without anybody asking for it, so it leaves alone who is writing. */
    private async enter(groupId: string, item?: WatchItem) {
        const manager = getSyncPlay()?.Manager;
        if (!this.api || !this.apiClient || !manager) throw new Error('Not signed in');

        // It went on playing while the people were chosen
        const playing = getPlayingItem();
        const startPositionTicks = playing && playing.id === item?.id ? playing.startPositionTicks : item?.startPositionTicks;
        const attempt = ++this.attempt;
        // The film that was closed a moment ago is not a reason to leave any more
        clearTimeout(this.closedTimer);
        this.closedTimer = undefined;
        this.steppedAway.delete(groupId);
        this.setState({ needsClickId: undefined, movedId: undefined, isConnecting: true });
        sessionStorage.setItem(STORAGE_KEY, groupId);
        // What they watch now would open on the way to the new one, and could stay
        const endReplacing = item && manager.getQueueCore().startReplacing();
        let isAsked = false;
        try {
            await this.waitForSocket();
            // The film that plays alone would otherwise keep playing below the shared one
            if (manager.isSyncPlayEnabled()) manager.disableSyncPlay(false);

            await this.join(this.api, groupId, !item, attempt);
            if (attempt !== this.attempt) return;

            if (item) await this.startItem(this.api, this.apiClient, groupId, item, startPositionTicks);
            isAsked = true;
        } catch (err) {
            if (attempt === this.attempt && !this.isReconnecting) sessionStorage.removeItem(STORAGE_KEY);
            throw err;
        } finally {
            endReplacing?.(isAsked);
            if (attempt === this.attempt) this.setState({ isConnecting: false });
            void refreshGroups();
        }
    }

    /** Asks a few times, unless something else is wanted in the meantime. */
    private async join(api: Api, groupId: string, isResuming: boolean, attempt: number) {
        const isIn = () => !!getSyncPlay()?.Manager.isSyncPlayEnabled();
        for (let i = 0; i < CONNECT_ATTEMPTS && !isIn(); i++) {
            await connectToGroup(api, groupId, isResuming);
            await waitUntil(isIn, CONNECT_TIMEOUT);
            if (attempt !== this.attempt) return;
        }
        if (!isIn()) throw new Error('No answer from the group');
    }

    /** Starts something new for the whole group. */
    private async startItem(api: Api, apiClient: ApiClient, groupId: string, item: WatchItem, startPositionTicks?: number) {
        if (!item.link) {
            await playbackManager.play({ ids: [ item.id ], serverId: item.serverId, startPositionTicks });
            return;
        }
        const { Id } = await addLink(api, groupId, item.link);
        getSyncPlay()?.Manager.getQueueCore().onReplaceSent();
        await apiClient.requestSyncPlaySetNewQueue({ PlayingQueue: [ Id ], PlayingItemPosition: 0, StartPositionTicks: startPositionTicks });
    }

    /** Puts an address or a film into the queue of the group this device is watching with. Starts it when nothing else runs. */
    async addToQueue(item: { link: CheckedLink } | { id: string }) {
        const { connectedId } = this.state;
        const manager = getSyncPlay()?.Manager;
        if (!this.api || !this.apiClient || !connectedId || !manager) throw new Error('Not in a group');

        const id = 'link' in item ? (await addLink(this.api, connectedId, item.link)).Id : item.id;
        const queue = manager.getQueueCore();
        const isBusy = linkStage.isOpen() || manager.isPlaybackActive() || queue.isStarting || !!heldStart.getItem();
        const isIdle = queue.isPlaylistEmpty() || !isBusy;
        if (isIdle) {
            finishWriting();
            const startPositionTicks = 'link' in item ? item.link.startMs * TICKS_PER_MS : 0;
            await this.apiClient.requestSyncPlaySetNewQueue({ PlayingQueue: [ id ], PlayingItemPosition: 0, StartPositionTicks: startPositionTicks });
            return;
        }

        const isOver = linkStage.getState().phase === 'ended' && queue.getCurrentPlaylistIndex() >= queue.getPlaylist().length - 1;
        const length = queue.getPlaylist().length;
        await this.apiClient.requestSyncPlayQueue({ ItemIds: [ id ], Mode: 'Queue' });
        if (isOver && await waitUntil(() => queue.getPlaylist().length > length, CONNECT_TIMEOUT)) manager.getController().nextItem();
    }

    /** Stops watching with the group on this device. The others go on, and the group stays. */
    disconnect() {
        const groupId = this.state.connectedId;
        this.attempt++;
        sessionStorage.removeItem(STORAGE_KEY);
        void linkStage.close();
        this.setState({ isConnecting: false });
        if (!groupId) return;

        this.steppedAway.add(groupId);
        void this.apiClient?.leaveSyncPlayGroup();
        getSyncPlay()?.Manager.disableSyncPlay(false);
    }

    /** The latest answer counts: whoever can't come is not in the group any more, so nothing opens here. Who watches goes on. */
    noteAnswers(groups: WatchGroup[], userId?: string) {
        const manager = getSyncPlay()?.Manager;
        for (const groupId of saidNo.note(groups, userId)) {
            if (groupId !== this.state.connectedId || !manager) continue;
            const isWatching = linkStage.isOpen() || manager.isPlaybackActive() || manager.getQueueCore().isStarting;
            if (isWatching) saidNo.forget(groupId);
            else this.disconnect();
        }
    }

    /** Whether what a group starts has to ask before it opens on this device. */
    hasToAsk(groupId: string) {
        return this.steppedAway.has(groupId) || saidNo.has(groupId);
    }

    private async restore() {
        const groupId = sessionStorage.getItem(STORAGE_KEY);
        if (!groupId || this.state.connectedId) return;
        // Whoever opened an invitation wants to go there, and not back to where this tab was
        if (isInvitationPath(window.location.hash)) {
            sessionStorage.removeItem(STORAGE_KEY);
            this.setState({ isConnecting: false });
            return;
        }
        try {
            await this.open(groupId);
        } catch (err) {
            console.warn('[WatchTogether] could not go back to the group', err);
        }
    }

    private onPlayerClosed() {
        clearTimeout(this.closedTimer);
        this.closedTimer = undefined;
        if (linkStage.isOpen()) return;
        const syncPlay = getSyncPlay();
        // Something newer is on its way, so it is too early to say that nobody watches here
        if (this.state.isConnecting || syncPlay?.Manager.getQueueCore().isExpectingNew()) {
            this.closedTimer = setTimeout(() => this.onPlayerClosed(), CLOSED_DELAY);
            return;
        }
        if (syncPlay?.Manager.isPlaybackActive() || syncPlay?.Manager.getQueueCore().isStarting) return;
        if (!this.isSocketOpen() || Date.now() - this.socketLostAt < LOST_DELAY) {
            void this.reconnect();
            return;
        }
        if (this.isFilmTaken) {
            this.isFilmTaken = false;
            this.hasReopened = true;
            void this.reconnect();
            return;
        }
        this.disconnect();
    }

    /** Notices when a step back that was meant for something else takes the film away. */
    private onMove(action: string, path: string) {
        if (path === FILM_PATH || path === STAGE_PATH) quietKeys();
        if (path === FILM_PATH) {
            this.filmOpenedAt ??= Date.now();
            return;
        }
        if (this.filmOpenedAt === undefined) return;
        const isShort = Date.now() - this.filmOpenedAt < TAKEN_DELAY;
        this.filmOpenedAt = undefined;
        this.isFilmTaken = isShort && action === 'POP' && !this.hasReopened;
        if (!isShort) this.hasReopened = false;
    }

    /** Another tab of this browser goes on with the film, so this one stops. */
    private onMoved(groupId: string) {
        const manager = getSyncPlay()?.Manager;
        this.attempt++;
        sessionStorage.removeItem(STORAGE_KEY);
        this.steppedAway.add(groupId);
        this.setState({ movedId: groupId, isConnecting: false });
        if (manager?.isSyncPlayEnabled()) manager.disableSyncPlay(false);
        void linkStage.close();
        if (getPlayingItem()) playbackManager.stop();
        void refreshGroups();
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
                if (!groupId) {
                    void linkStage.close();
                    return;
                }
                try {
                    await this.waitForSocket();
                    const isElsewhere = await this.isElsewhere();
                    // Somebody closed it here in the meantime
                    if (sessionStorage.getItem(STORAGE_KEY) !== groupId) continue;
                    if (isElsewhere) {
                        this.onMoved(groupId);
                        return;
                    }
                    await this.enter(groupId);
                    // Or it would join a second time over the same connection, and open the film again
                    this.wasSocketOpen = true;
                    return;
                } catch (err) {
                    const status = (err as { response?: { status?: number } }).response?.status;
                    const isGone = status === 401 || status === 403 || status === 404;
                    if (isGone || Date.now() > end) {
                        console.warn('[WatchTogether] could not reconnect', err);
                        sessionStorage.removeItem(STORAGE_KEY);
                        void linkStage.close();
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
