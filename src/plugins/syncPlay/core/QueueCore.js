/**
 * Module that manages the queue of SyncPlay.
 * @module components/syncPlay/core/QueueCore
 */

import Events from '../../../utils/events.ts';
import globalize from '../../../lib/globalize';
import toast from '../../../components/toast/toast';
import * as Helper from './Helper';

/** Milliseconds the group has to answer with what somebody here picked. */
const REPLACE_TIMEOUT = 5000;

/** Whether the same place in the list has another file now. */
const isBetterFile = ({ playQueueUpdate: before }, now) => {
    const [ was, is ] = [ before, now ].map(i => i?.Playlist?.[i.PlayingItemIndex]);
    return !!was && !!is && was.PlaylistItemId === is.PlaylistItemId && was.ItemId !== is.ItemId;
};

/**
 * Class that manages the queue of SyncPlay.
 */
class QueueCore {
    constructor() {
        this.manager = null;
        this.lastPlayQueueUpdate = null;
        this.playlist = [];
        /** Whether an item is being opened. */
        this.isStarting = false;
        // Plays addresses from the internet, set by features/watchTogether.
        this.linkStage = null;
        // Whether what the group plays has to wait here, because somebody is writing. Set by features/watchTogether.
        this.holdBack = null;
        this.receivedAt = 0;
        // Every start gets a number, so an older one can see that it is not needed any more.
        this.startRun = 0;
        // Somebody here picks something new for the group. Until it comes, nothing else opens.
        this.replacing = null;
    }

    /**
     * Forgets the group's queue, so the same one is not taken for old news when joining again.
     */
    reset() {
        this.lastPlayQueueUpdate = null;
        this.playlist = [];
    }

    /**
     * Initializes the core.
     * @param {Manager} syncPlayManager The SyncPlay manager.
     */
    init(syncPlayManager) {
        this.manager = syncPlayManager;
    }

    /**
     * Handles the change in the play queue.
     * @param {Object} apiClient The ApiClient.
     * @param {Object} newPlayQueue The new play queue.
     */
    updatePlayQueue(apiClient, newPlayQueue) {
        newPlayQueue.LastUpdate = new Date(newPlayQueue.LastUpdate);

        if (newPlayQueue.LastUpdate.getTime() <= this.getLastUpdateTime()) {
            console.debug('SyncPlay updatePlayQueue: ignoring old update', newPlayQueue);
            return;
        }

        console.debug('SyncPlay updatePlayQueue:', newPlayQueue);
        if (newPlayQueue.Reason === 'NewPlaylist' && this.replacing?.isSent) this.replacing = null;

        const serverId = apiClient.serverInfo().Id;

        this.onPlayQueueUpdate(apiClient, newPlayQueue, serverId).then((previous) => {
            if (newPlayQueue.LastUpdate.getTime() < this.getLastUpdateTime()) {
                console.warn('SyncPlay updatePlayQueue: trying to apply old update.', newPlayQueue);
                throw new Error('Trying to apply old update');
            }

            Events.trigger(this.manager, 'queuechange');

            // Ignore if remote player is self-managed (has own SyncPlay manager running).
            if (this.manager.isRemote()) {
                console.warn('SyncPlay updatePlayQueue: remote player has own SyncPlay manager.');
                return;
            }

            const playerWrapper = this.manager.getPlayerWrapper();

            switch (newPlayQueue.Reason) {
                case 'NewPlaylist': {
                    if (isBetterFile(previous, newPlayQueue)) toast(globalize.translate('BetterFileHere'));
                    if (!this.manager.isFollowingGroupPlayback()) {
                        this.manager.followGroupPlayback(apiClient).then(() => {
                            this.startPlayback(apiClient);
                        });
                    } else {
                        this.startPlayback(apiClient);
                    }
                    break;
                }
                case 'SetCurrentItem':
                case 'NextItem':
                case 'PreviousItem': {
                    playerWrapper.onQueueUpdate();

                    const playlistItemId = this.getCurrentPlaylistItemId();
                    this.setCurrentPlaylistItem(apiClient, playlistItemId);
                    break;
                }
                case 'RemoveItems': {
                    playerWrapper.onQueueUpdate();

                    const index = previous.playQueueUpdate.PlayingItemIndex;
                    const oldPlaylistItemId = index === -1 ? null : previous.playlist[index].PlaylistItemId;
                    const playlistItemId = this.getCurrentPlaylistItemId();
                    if (oldPlaylistItemId !== playlistItemId) {
                        this.setCurrentPlaylistItem(apiClient, playlistItemId);
                    }
                    break;
                }
                case 'MoveItem':
                case 'Queue':
                case 'QueueNext': {
                    playerWrapper.onQueueUpdate();
                    break;
                }
                case 'RepeatMode':
                    playerWrapper.localSetRepeatMode(this.getRepeatMode());
                    break;
                case 'ShuffleMode':
                    playerWrapper.localSetQueueShuffleMode(this.getShuffleMode());
                    break;
                default:
                    console.error('SyncPlay updatePlayQueue: unknown reason for update:', newPlayQueue.Reason);
                    break;
            }
        }).catch((error) => {
            console.warn('SyncPlay updatePlayQueue:', error);
        });
    }

    /**
     * Called when a play queue update needs to be applied.
     * @param {Object} apiClient The ApiClient.
     * @param {Object} playQueueUpdate The play queue update.
     * @param {string} serverId The server identifier.
     * @returns {Promise} A promise that gets resolved when update is applied.
     */
    onPlayQueueUpdate(apiClient, playQueueUpdate, serverId) {
        const oldPlayQueueUpdate = this.lastPlayQueueUpdate;
        const oldPlaylist = this.playlist;

        const itemIds = playQueueUpdate.Playlist.map(queueItem => queueItem.ItemId);
        const receivedAt = Date.now();

        if (!itemIds.length) {
            if (this.lastPlayQueueUpdate && playQueueUpdate.LastUpdate.getTime() <= this.getLastUpdateTime()) {
                return Promise.reject(new Error('Trying to apply old update'));
            }

            this.lastPlayQueueUpdate = playQueueUpdate;
            this.playlist = [];

            return Promise.resolve({
                playQueueUpdate: oldPlayQueueUpdate,
                playlist: oldPlaylist
            });
        }

        const setMixedPlaylist = (items) => {
            if (this.lastPlayQueueUpdate && playQueueUpdate.LastUpdate.getTime() <= this.getLastUpdateTime()) {
                throw new Error('Trying to apply old update');
            }

            this.lastPlayQueueUpdate = playQueueUpdate;
            this.receivedAt = receivedAt;
            this.playlist = items;
            return { playQueueUpdate: oldPlayQueueUpdate, playlist: oldPlaylist };
        };

        if (playQueueUpdate.Playlist.some(queueItem => queueItem.IsLink)) {
            return this.getMixedItems(apiClient, playQueueUpdate.Playlist, serverId).then(setMixedPlaylist);
        }

        return Helper.getItemsForPlayback(apiClient, {
            Ids: itemIds.join(',')
        }).then((result) => {
            return Helper.translateItemsForPlayback(apiClient, result.Items, {
                ids: itemIds,
                serverId: serverId
            }).then((items) => {
                if (this.lastPlayQueueUpdate && playQueueUpdate.LastUpdate.getTime() <= this.getLastUpdateTime()) {
                    throw new Error('Trying to apply old update');
                }

                for (let i = 0; i < items.length; i++) {
                    items[i].PlaylistItemId = playQueueUpdate.Playlist[i].PlaylistItemId;
                }

                this.lastPlayQueueUpdate = playQueueUpdate;
                this.receivedAt = receivedAt;
                this.playlist = items;

                return {
                    playQueueUpdate: oldPlayQueueUpdate,
                    playlist: oldPlaylist
                };
            });
        });
    }

    /**
     * Gets the films and the addresses of a mixed queue, in its order.
     * @param {Object} apiClient The ApiClient.
     * @param {Array} queueItems The items as the server knows them.
     * @param {string} serverId The server identifier.
     * @returns {Promise<Array>} The items to play.
     */
    async getMixedItems(apiClient, queueItems, serverId) {
        const filmIds = [...new Set(queueItems.filter(queueItem => !queueItem.IsLink).map(queueItem => queueItem.ItemId))];
        const linkIds = queueItems.filter(queueItem => queueItem.IsLink).map(queueItem => queueItem.ItemId);
        const [films, links] = await Promise.all([
            filmIds.length ? Helper.getItemsForPlayback(apiClient, { Ids: filmIds.join(',') }).then(result => result.Items) : [],
            this.linkStage?.getLinks(linkIds) ?? []
        ]);

        return queueItems.map(({ ItemId, PlaylistItemId, IsLink }) => {
            const link = IsLink && links.find(i => i.Id === ItemId);
            const film = !IsLink && films.find(i => i.Id === ItemId);
            return {
                Id: ItemId,
                Name: link?.Title ?? '',
                RunTimeTicks: link?.RunTimeTicks ?? undefined,
                MediaType: 'Video',
                Type: 'Video',
                ServerId: serverId,
                ...film,
                IsLink,
                Link: link || undefined,
                PlaylistItemId
            };
        });
    }

    /**
     * Gets where the group is right now, also before this device has started.
     * @returns {number} The position, in milliseconds.
     */
    getGroupMillis() {
        const command = this.manager.getLastPlaybackCommand();
        let ticks;
        if (command && command.PlaylistItemId === this.getCurrentPlaylistItemId() && command.EmittedAt.getTime() >= this.getLastUpdateTime()) {
            ticks = command.PositionTicks;
            if (command.Command === 'Unpause') {
                ticks = Math.max(this.manager.getPlaybackCore().estimateCurrentTicks(ticks, command.When), ticks);
            }
        } else {
            ticks = this.getStartPositionTicks();
            if (this.lastPlayQueueUpdate?.IsPlaying) ticks += (Date.now() - this.receivedAt) * Helper.TicksPerMillisecond;
        }

        const runTime = this.getCurrentItem()?.RunTimeTicks;
        return Math.max(runTime ? Math.min(ticks, runTime) : ticks, 0) / Helper.TicksPerMillisecond;
    }

    /**
     * Plays the current address. Unlike a film it may take its time, an advertisement can come first.
     * @param {Object} apiClient The ApiClient.
     */
    startLink(apiClient) {
        const item = this.getCurrentItem();
        if (!this.linkStage || !item.Link) {
            toast(globalize.translate('MessageSyncPlayErrorMedia'));
            this.manager.haltGroupPlayback(apiClient);
            return;
        }

        this.linkStage.open(item.Link, () => this.getGroupMillis(), () => this.sendReady(apiClient)).catch((error) => {
            console.error('SyncPlay startLink:', error);
        });
    }

    /**
     * Gets the queue with who added what.
     * @returns {Array} The items, each with an AddedBy.
     */
    getSharedQueue() {
        const added = this.lastPlayQueueUpdate?.Playlist ?? [];
        return this.playlist.map((item, i) => ({ ...item, AddedBy: added[i]?.AddedBy }));
    }

    /**
     * Gets the current item of the queue.
     * @returns {Object} The item, or undefined.
     */
    getCurrentItem() {
        return this.playlist[this.getCurrentPlaylistIndex()];
    }

    /**
     * Pauses and tells the server where this player is.
     * @param {Object} apiClient The ApiClient.
     */
    async sendReady(apiClient) {
        const playerWrapper = this.manager.getPlayerWrapper();
        playerWrapper.localPause();

        const currentTime = new Date();
        const now = this.manager.timeSyncCore.localDateToRemote(currentTime);
        const currentPosition = (playerWrapper.currentTimeAsync ?
            await playerWrapper.currentTimeAsync() :
            playerWrapper.currentTime());
        const currentPositionTicks = Math.round(currentPosition * Helper.TicksPerMillisecond);
        const isPlaying = playerWrapper.isPlaying();

        apiClient.requestSyncPlayReady({
            When: now.toISOString(),
            PositionTicks: currentPositionTicks,
            IsPlaying: isPlaying,
            PlaylistItemId: this.getCurrentPlaylistItemId()
        });
    }

    /**
     * Sends a SyncPlayBuffering request on playback start.
     * @param {Object} apiClient The ApiClient.
     * @param {string} origin The origin of the wait call, used for debug.
     */
    scheduleReadyRequestOnPlaybackStart(apiClient, origin) {
        const run = ++this.startRun;
        this.isStarting = true;
        Helper.waitForEventOnce(this.manager, 'playbackstart', Helper.WaitForEventDefaultTimeout, ['playbackerror']).then(() => {
            // The newer one has its own answer for the group
            if (run !== this.startRun) return;
            this.isStarting = false;
            console.debug('SyncPlay scheduleReadyRequestOnPlaybackStart: local pause and notify server.');
            return this.sendReady(apiClient);
        }).catch((error) => {
            if (run !== this.startRun) return;
            this.isStarting = false;
            console.error('Error while waiting for `playbackstart` event!', origin, error);
            if (!this.manager.isSyncPlayEnabled()) {
                toast(globalize.translate('MessageSyncPlayErrorMedia'));
            }

            this.manager.haltGroupPlayback(apiClient);
        });
    }

    /**
     * Somebody here is about to pick something new, so what the group played before does not open on the way.
     * @returns {Function} Has to be called when the group was asked, or when that failed.
     */
    startReplacing() {
        const replacing = { isSent: false, hasSkipped: false };
        this.replacing = replacing;
        const end = () => {
            if (this.replacing !== replacing) return;
            this.replacing = null;
            if (replacing.hasSkipped && this.manager.isSyncPlayEnabled()) this.startPlayback(this.manager.getApiClient());
        };
        return (isAsked) => {
            if (isAsked) setTimeout(end, REPLACE_TIMEOUT);
            else end();
        };
    }

    /**
     * The group is asked for something new now. The next queue with a new list is the answer.
     */
    onReplaceSent() {
        if (this.replacing) this.replacing.isSent = true;
    }

    /**
     * Whether something new was asked for and is not here yet. Only looks.
     * @returns {boolean} _true_ until it arrives.
     */
    isExpectingNew() {
        return !!this.replacing;
    }

    /**
     * Whether something new is on its way. What opens now is remembered for the case that nothing comes.
     * @returns {boolean} _true_ if nothing else may open.
     */
    isReplacing() {
        if (!this.replacing) return false;
        this.replacing.hasSkipped = true;
        return true;
    }

    /**
     * Whether to leave the page as it is. Whoever holds it back starts the playback later.
     * @returns {boolean} _true_ if nothing may open now.
     */
    isHeldBack() {
        return !this.linkStage?.isOpen() && !!this.holdBack?.();
    }

    /**
     * Prepares this client for playback by loading the group's content.
     * @param {Object} apiClient The ApiClient.
     */
    startPlayback(apiClient) {
        if (!this.manager.isFollowingGroupPlayback()) {
            console.debug('SyncPlay startPlayback: ignoring, not following playback.');
            return Promise.reject();
        }

        if (this.isPlaylistEmpty()) {
            console.debug('SyncPlay startPlayback: empty playlist.');
            return;
        }

        if (this.isReplacing() || this.isHeldBack()) return;

        const run = ++this.startRun;
        if (this.getCurrentItem()?.IsLink) {
            this.isStarting = false;
            this.startLink(apiClient);
            return;
        }

        if (this.linkStage?.isOpen() || this.linkStage?.isClosing) {
            this.isStarting = true;
            this.linkStage.close().then(() => {
                if (run === this.startRun) this.startPlayback(apiClient);
            });
            return;
        }

        const serverId = apiClient.serverInfo().Id;
        const playerWrapper = this.manager.getPlayerWrapper();

        // After a lost connection the right film is still open
        const currentItem = this.playlist[this.getCurrentPlaylistIndex()];
        if (currentItem && playerWrapper.isPlaybackActive() && playerWrapper.getCurrentItemId() === currentItem.Id) {
            this.isStarting = false;
            playerWrapper.localCancelStart();
            this.sendReady(apiClient);
            return;
        }

        this.scheduleReadyRequestOnPlaybackStart(apiClient, 'startPlayback');

        // The library does not know the addresses, so only the current film is looked up next to them.
        const hasLinks = this.playlist.some(item => item.IsLink);
        playerWrapper.localPlay({
            ids: hasLinks ? [currentItem.Id] : this.getPlaylistAsItemIds(),
            // The server says where the group is now, so the age of the queue must not be added to it.
            startPositionTicks: Math.round(this.getGroupMillis() * Helper.TicksPerMillisecond),
            startIndex: hasLinks ? 0 : this.getCurrentPlaylistIndex(),
            serverId: serverId
        }).catch((error) => {
            console.error(error);
            toast(globalize.translate('MessageSyncPlayErrorMedia'));
        });
    }

    /**
     * Sets the current playing item.
     * @param {Object} apiClient The ApiClient.
     * @param {string} playlistItemId The playlist id of the item to play.
     */
    setCurrentPlaylistItem(apiClient, playlistItemId) {
        if (!this.manager.isFollowingGroupPlayback()) {
            console.debug('SyncPlay setCurrentPlaylistItem: ignoring, not following playback.');
            return;
        }

        if (this.isReplacing() || this.isHeldBack()) return;

        if (this.getCurrentItem()?.IsLink || this.linkStage?.isOpen() || this.linkStage?.isClosing) {
            this.startPlayback(apiClient);
            return;
        }

        this.scheduleReadyRequestOnPlaybackStart(apiClient, 'setCurrentPlaylistItem');

        const playerWrapper = this.manager.getPlayerWrapper();
        playerWrapper.localSetCurrentPlaylistItem(playlistItemId);
    }

    /**
     * Gets the index of the current playing item.
     * @returns {number} The index of the playing item.
     */
    getCurrentPlaylistIndex() {
        if (this.lastPlayQueueUpdate) {
            return this.lastPlayQueueUpdate.PlayingItemIndex;
        } else {
            return -1;
        }
    }

    /**
     * Gets the playlist item id of the playing item.
     * @returns {string} The playlist item id.
     */
    getCurrentPlaylistItemId() {
        if (this.lastPlayQueueUpdate) {
            const index = this.lastPlayQueueUpdate.PlayingItemIndex;
            return index === -1 ? null : this.playlist[index].PlaylistItemId;
        } else {
            return null;
        }
    }

    /**
     * Gets a copy of the playlist.
     * @returns {Array} The playlist.
     */
    getPlaylist() {
        return this.playlist.slice(0);
    }

    /**
     * Checks if playlist is empty.
     * @returns {boolean} _true_ if playlist is empty, _false_ otherwise.
     */
    isPlaylistEmpty() {
        return this.playlist.length === 0;
    }

    /**
     * Gets the last update time as date, if any.
     * @returns {Date} The date.
     */
    getLastUpdate() {
        if (this.lastPlayQueueUpdate) {
            return this.lastPlayQueueUpdate.LastUpdate;
        } else {
            return null;
        }
    }

    /**
     * Gets the time of when the queue has been updated.
     * @returns {number} The last update time.
     */
    getLastUpdateTime() {
        if (this.lastPlayQueueUpdate) {
            return this.lastPlayQueueUpdate.LastUpdate.getTime();
        } else {
            return 0;
        }
    }

    /**
     * Gets the last reported start position ticks of playing item.
     * @returns {number} The start position ticks.
     */
    getStartPositionTicks() {
        if (this.lastPlayQueueUpdate) {
            return this.lastPlayQueueUpdate.StartPositionTicks;
        } else {
            return 0;
        }
    }

    /**
     * Gets the list of item identifiers in the playlist.
     * @returns {Array} The list of items.
     */
    getPlaylistAsItemIds() {
        if (this.lastPlayQueueUpdate) {
            return this.lastPlayQueueUpdate.Playlist.map(queueItem => queueItem.ItemId);
        } else {
            return [];
        }
    }

    /**
     * Gets the repeat mode.
     * @returns {string} The repeat mode.
     */
    getRepeatMode() {
        if (this.lastPlayQueueUpdate) {
            return this.lastPlayQueueUpdate.RepeatMode;
        } else {
            return 'Sorted';
        }
    }
    /**
     * Gets the shuffle mode.
     * @returns {string} The shuffle mode.
     */
    getShuffleMode() {
        if (this.lastPlayQueueUpdate) {
            return this.lastPlayQueueUpdate.ShuffleMode;
        } else {
            return 'RepeatNone';
        }
    }
}

export default QueueCore;
