/**
 * Module that manages the playback of SyncPlay.
 * @module components/syncPlay/core/PlaybackCore
 */

import Events from '../../../utils/events.ts';
import { toBoolean, toFloat } from '../../../utils/string.ts';
import { getBufferedSeconds, getCatchUpRate, getCoarseRate } from './catchUp.ts';
import * as Helper from './Helper';
import { getSetting } from './Settings';

/** A device this far away, in milliseconds, is not worth catching up slowly when the group waits for everyone. */
const JUMP_DISTANCE = 10000;
/** After a jump the player needs time to load. */
const JUMP_PAUSE = 30000;
/** Differences below this, in milliseconds, are made up by playing faster and not by a jump, which stops the film. */
const LATE_START_DISTANCE = 3000;
/** Milliseconds after which a player with a few speeds jumps, and one with none. */
const COARSE_JUMP_DISTANCE = 5000;
const ROUGH_JUMP_DISTANCE = 1200;
/** Milliseconds between two of those jumps, each of them loads for a moment. */
const ROUGH_JUMP_PAUSE = 10000;

/**
 * Class that manages the playback of SyncPlay.
 */
class PlaybackCore {
    constructor() {
        this.manager = null;
        this.timeSyncCore = null;

        this.syncEnabled = false;
        this.playbackDiffMillis = 0; // Used for stats and remote time sync.
        this.syncAttempts = 0;
        this.lastSyncTime = new Date();

        this.playerIsBuffering = false;

        this.lastCommand = null; // Last scheduled playback command, might not be the latest one.
        this.scheduledCommandTimeout = null;
        this.syncTimeout = null;

        // What the group does when somebody falls behind.
        this.behindMode = 'PauseEveryone';
        // The item this player already played together with the group.
        this.followedItemId = null;
        // Where to pause, while this player still plays towards it.
        this.pauseAtTicks = null;
        this.lastJump = 0;
        // Changes when this device leaves the group.
        this.membership = 0;

        this.loadPreferences();
    }

    /**
     * Initializes the core.
     * @param {Manager} syncPlayManager The SyncPlay manager.
     */
    init(syncPlayManager) {
        this.manager = syncPlayManager;
        this.timeSyncCore = syncPlayManager.getTimeSyncCore();

        Events.on(this.manager, 'settings-update', () => {
            this.loadPreferences();
        });
    }

    /**
     * Loads preferences from saved settings.
     */
    loadPreferences() {
        // Minimum required delay for SpeedToSync to kick in, in milliseconds.
        this.minDelaySpeedToSync = toFloat(getSetting('minDelaySpeedToSync'), 60.0);

        // Maximum delay after which SkipToSync is used instead of SpeedToSync, in milliseconds.
        this.maxDelaySpeedToSync = toFloat(getSetting('maxDelaySpeedToSync'), 3000.0);

        // Time during which the playback is sped up, in milliseconds.
        this.speedToSyncDuration = toFloat(getSetting('speedToSyncDuration'), 1000.0);

        // Minimum required delay for SkipToSync to kick in, in milliseconds.
        this.minDelaySkipToSync = toFloat(getSetting('minDelaySkipToSync'), 400.0);

        // Whether SpeedToSync should be used.
        this.useSpeedToSync = toBoolean(getSetting('useSpeedToSync'), true);

        // Whether SkipToSync should be used.
        this.useSkipToSync = toBoolean(getSetting('useSkipToSync'), true);

        // Whether sync correction during playback is active.
        this.enableSyncCorrection = toBoolean(getSetting('enableSyncCorrection'), false);
    }

    /**
     * Forgets everything the group asked for. When a lost connection comes back, commands from long ago
     * arrive first, and what they wait for must not move the film that opens next.
     */
    leaveGroup() {
        this.membership++;
        clearTimeout(this.scheduledCommandTimeout);
        clearTimeout(this.syncTimeout);
        this.syncEnabled = false;
        this.followedItemId = null;
        this.pauseAtTicks = null;
        this.lastCommand = null;
    }

    /**
     * Waits for an event of the player. Nothing follows once this device has left the group.
     * @param {string} eventType The event.
     * @param {number} [timeout] Milliseconds after which it is rejected.
     * @returns {Promise} A promise that gets resolved with the event.
     */
    waitForEvent(eventType, timeout) {
        const { membership } = this;
        return new Promise((resolve, reject) => {
            Helper.waitForEventOnce(this.manager, eventType, timeout).then(() => {
                if (membership === this.membership) resolve();
            }, (error) => {
                if (membership === this.membership) reject(error);
            });
        });
    }

    /**
     * Called by player wrapper when playback starts.
     */
    onPlaybackStart(player, state) {
        Events.trigger(this.manager, 'playbackstart', [player, state]);
    }

    /**
     * Called by player wrapper when playback stops.
     */
    onPlaybackStop(stopInfo) {
        this.lastCommand = null;
        Events.trigger(this.manager, 'playbackstop', [stopInfo]);
    }

    /**
     * Called by player wrapper when playback unpauses.
     */
    onUnpause() {
        Events.trigger(this.manager, 'unpause');
    }

    /**
     * Called by player wrapper when playback pauses.
     */
    onPause() {
        Events.trigger(this.manager, 'pause');
    }

    /**
     * Called by player wrapper on playback progress.
     * @param {Object} event The time update event.
     * @param {Object} timeUpdateData The time update data.
     */
    onTimeUpdate(event, timeUpdateData) {
        if (this.pauseAtTicks === null) {
            this.syncPlaybackTime(timeUpdateData);
        } else {
            this.playUntilPause(timeUpdateData.currentPosition);
        }
        Events.trigger(this.manager, 'timeupdate', [event, timeUpdateData]);
    }

    /**
     * Called by player wrapper when player is ready to play.
     */
    onReady() {
        this.playerIsBuffering = false;
        this.sendBufferingRequest(false);
        Events.trigger(this.manager, 'ready');
    }

    /**
     * Called by player wrapper when player is buffering.
     */
    onBuffering(isAd = false) {
        this.playerIsBuffering = true;
        this.sendBufferingRequest(true, isAd);
        Events.trigger(this.manager, 'buffering');
    }

    /**
     * Sends a buffering request to the server.
     * @param {boolean} isBuffering Whether this client is buffering or not.
     */
    async sendBufferingRequest(isBuffering = true, isAd = false) {
        const playerWrapper = this.manager.getPlayerWrapper();
        const currentPosition = (playerWrapper.currentTimeAsync ?
            await playerWrapper.currentTimeAsync() :
            playerWrapper.currentTime());
        const currentPositionTicks = Math.round(currentPosition * Helper.TicksPerMillisecond);
        const isPlaying = playerWrapper.isPlaying();

        const currentTime = new Date();
        const now = this.timeSyncCore.localDateToRemote(currentTime);
        const playlistItemId = this.manager.getQueueCore().getCurrentPlaylistItemId();

        const options = {
            When: now.toISOString(),
            PositionTicks: currentPositionTicks,
            IsPlaying: isPlaying,
            PlaylistItemId: playlistItemId
        };

        const apiClient = this.manager.getApiClient();
        if (isBuffering) {
            if (isAd) options.IsAd = true;
            apiClient.requestSyncPlayBuffering(options);
        } else {
            apiClient.requestSyncPlayReady(options);
        }
    }

    /**
     * Gets playback buffering status.
     * @returns {boolean} _true_ if player is buffering, _false_ otherwise.
     */
    isBuffering() {
        return this.playerIsBuffering;
    }

    /**
     * Applies a command and checks the playback state if a duplicate command is received.
     * @param {Object} command The playback command.
     */
    async applyCommand(command) {
        // Check if duplicate.
        if (this.lastCommand
            && this.lastCommand.When.getTime() === command.When.getTime()
            && this.lastCommand.PositionTicks === command.PositionTicks
            && this.lastCommand.Command === command.Command
            && this.lastCommand.PlaylistItemId === command.PlaylistItemId
        ) {
            // Duplicate command found, check playback state and correct if needed.
            console.debug('SyncPlay applyCommand: duplicate command received!', command);

            // Determine if past command or future one.
            const currentTime = new Date();
            const whenLocal = this.timeSyncCore.remoteDateToLocal(command.When);
            if (whenLocal > currentTime) {
                // Command should be already scheduled, not much we can do.
                // TODO: should re-apply or just drop?
                console.debug('SyncPlay applyCommand: command already scheduled.', command);
                return;
            } else {
                // Check if playback state matches requested command.
                const playerWrapper = this.manager.getPlayerWrapper();
                const currentPositionTicks = Math.round((playerWrapper.currentTimeAsync ?
                    await playerWrapper.currentTimeAsync() :
                    playerWrapper.currentTime()) * Helper.TicksPerMillisecond);
                const isPlaying = playerWrapper.isPlaying();

                switch (command.Command) {
                    case 'Unpause':
                        // Check playback state only, as position ticks will be corrected by sync.
                        if (!isPlaying) {
                            this.scheduleUnpause(command.When, command.PositionTicks);
                        }
                        break;
                    case 'Pause':
                        // FIXME: check range instead of fixed value for ticks.
                        if (isPlaying || currentPositionTicks !== command.PositionTicks) {
                            this.schedulePause(command.When, command.PositionTicks);
                        }
                        break;
                    case 'Stop':
                        if (isPlaying) {
                            this.scheduleStop(command.When);
                        }
                        break;
                    case 'Seek':
                        // During seek, playback is paused.
                        // FIXME: check range instead of fixed value for ticks.
                        if (isPlaying || currentPositionTicks !== command.PositionTicks) {
                            // Account for player imperfections, we got half a second of tollerance we can play with
                            // (the server tollerates a range of values when client reports that is ready).
                            const rangeWidth = 100; // In milliseconds.
                            // eslint-disable-next-line sonarjs/pseudo-random
                            const randomOffsetTicks = Math.round((Math.random() - 0.5) * rangeWidth) * Helper.TicksPerMillisecond;
                            this.scheduleSeek(command.When, command.PositionTicks + randomOffsetTicks);
                            console.debug('SyncPlay applyCommand: adding random offset to force seek:', randomOffsetTicks, command);
                        } else {
                            // All done, I guess?
                            this.sendBufferingRequest(false);
                        }
                        break;
                    default:
                        console.error('SyncPlay applyCommand: command is not recognised:', command);
                        break;
                }

                // All done.
                return;
            }
        }

        // Applying command.
        this.lastCommand = command;

        // Ignore if remote player has local SyncPlay manager.
        if (this.manager.isRemote()) {
            return;
        }

        switch (command.Command) {
            case 'Unpause':
                this.scheduleUnpause(command.When, command.PositionTicks);
                break;
            case 'Pause':
                this.schedulePause(command.When, command.PositionTicks);
                break;
            case 'Stop':
                this.scheduleStop(command.When);
                break;
            case 'Seek':
                this.scheduleSeek(command.When, command.PositionTicks);
                break;
            default:
                console.error('SyncPlay applyCommand: command is not recognised:', command);
                break;
        }
    }

    /**
     * Schedules a resume playback on the player at the specified clock time.
     * @param {Date} playAtTime The server's UTC time at which to resume playback.
     * @param {number} positionTicks The PositionTicks from where to resume.
     */
    async scheduleUnpause(playAtTime, positionTicks) {
        this.clearScheduledCommand();
        const itemId = this.manager.getQueueCore().getCurrentPlaylistItemId();
        const hasFollowed = this.followedItemId === itemId;
        this.followedItemId = itemId;
        const enableSyncTimeout = this.maxDelaySpeedToSync / 2.0;
        const currentTime = new Date();
        const playAtTimeLocal = this.timeSyncCore.remoteDateToLocal(playAtTime);

        const playerWrapper = this.manager.getPlayerWrapper();
        const currentPositionTicks = (playerWrapper.currentTimeAsync ?
            await playerWrapper.currentTimeAsync() :
            playerWrapper.currentTime()) * Helper.TicksPerMillisecond;

        if (playAtTimeLocal > currentTime) {
            const playTimeout = playAtTimeLocal - currentTime;

            // Seek only if delay is noticeable.
            const isOwnPace = hasFollowed && this.behindMode === 'ShowOnly';
            if (!isOwnPace && (currentPositionTicks - positionTicks) > this.minDelaySkipToSync * Helper.TicksPerMillisecond) {
                this.localSeek(positionTicks);
            }

            this.scheduledCommandTimeout = setTimeout(() => {
                this.localUnpause();
                Events.trigger(this.manager, 'notify-osd', ['unpause']);

                this.syncTimeout = setTimeout(() => {
                    this.syncEnabled = true;
                }, enableSyncTimeout);
            }, playTimeout);

            console.debug('Scheduled unpause in', playTimeout / 1000.0, 'seconds.');
        } else {
            // Group playback already started.
            const serverPositionTicks = this.estimateCurrentTicks(positionTicks, playAtTime);
            if (!hasFollowed || !this.canStayBehind(serverPositionTicks - currentPositionTicks)) {
                this.waitForEvent('unpause').then(() => {
                    this.localSeek(serverPositionTicks);
                });
            }
            this.localUnpause();
            setTimeout(() => {
                Events.trigger(this.manager, 'notify-osd', ['unpause']);
            }, 100);

            this.syncTimeout = setTimeout(() => {
                this.syncEnabled = true;
            }, enableSyncTimeout);

            console.debug(`SyncPlay scheduleUnpause: unpause now from ${serverPositionTicks} (was at ${currentPositionTicks}).`);
        }
    }

    /**
     * Schedules a pause playback on the player at the specified clock time.
     * @param {Date} pauseAtTime The server's UTC time at which to pause playback.
     * @param {number} positionTicks The PositionTicks where player will be paused.
     */
    schedulePause(pauseAtTime, positionTicks) {
        this.clearScheduledCommand();
        const currentTime = new Date();
        const pauseAtTimeLocal = this.timeSyncCore.remoteDateToLocal(pauseAtTime);

        const callback = async () => {
            if (this.behindMode === 'ShowOnly') {
                this.localPause();
                return;
            }

            const playerWrapper = this.manager.getPlayerWrapper();
            const currentPosition = playerWrapper.currentTimeAsync ?
                await playerWrapper.currentTimeAsync() :
                playerWrapper.currentTime();
            if (this.behindMode === 'CatchUp'
                && playerWrapper.isPlaying()
                && positionTicks / Helper.TicksPerMillisecond - currentPosition > 1000
            ) {
                // A pause is the best moment to catch up without missing anything
                this.pauseAtTicks = positionTicks;
                return;
            }

            this.waitForEvent('pause', Helper.WaitForPlayerEventTimeout).then(() => {
                this.localSeek(positionTicks);
            }).catch(() => {
                // Player was already paused, seeking.
                this.localSeek(positionTicks);
            });
            this.localPause();
        };

        if (pauseAtTimeLocal > currentTime) {
            const pauseTimeout = pauseAtTimeLocal - currentTime;
            this.scheduledCommandTimeout = setTimeout(callback, pauseTimeout);

            console.debug('Scheduled pause in', pauseTimeout / 1000.0, 'seconds.');
        } else {
            callback();
            console.debug('SyncPlay schedulePause: now.');
        }
    }

    /**
     * Schedules a stop playback on the player at the specified clock time.
     * @param {Date} stopAtTime The server's UTC time at which to stop playback.
     */
    scheduleStop(stopAtTime) {
        this.clearScheduledCommand();
        const currentTime = new Date();
        const stopAtTimeLocal = this.timeSyncCore.remoteDateToLocal(stopAtTime);

        const callback = () => {
            this.localStop();
        };

        if (stopAtTimeLocal > currentTime) {
            const stopTimeout = stopAtTimeLocal - currentTime;
            this.scheduledCommandTimeout = setTimeout(callback, stopTimeout);

            console.debug('Scheduled stop in', stopTimeout / 1000.0, 'seconds.');
        } else {
            callback();
            console.debug('SyncPlay scheduleStop: now.');
        }
    }

    /**
     * Schedules a seek playback on the player at the specified clock time.
     * @param {Date} seekAtTime The server's UTC time at which to seek playback.
     * @param {number} positionTicks The PositionTicks where player will be seeked.
     */
    scheduleSeek(seekAtTime, positionTicks) {
        this.clearScheduledCommand();
        const currentTime = new Date();
        const seekAtTimeLocal = this.timeSyncCore.remoteDateToLocal(seekAtTime);

        const callback = () => {
            this.localUnpause();
            this.localSeek(positionTicks);

            this.waitForEvent('ready', Helper.WaitForEventDefaultTimeout).then(() => {
                this.localPause();
                this.sendBufferingRequest(false);
            }).catch((error) => {
                console.error(`Timed out while waiting for 'ready' event! Seeking to ${positionTicks}.`, error);
                this.localSeek(positionTicks);
            });
        };

        if (seekAtTimeLocal > currentTime) {
            const seekTimeout = seekAtTimeLocal - currentTime;
            this.scheduledCommandTimeout = setTimeout(callback, seekTimeout);

            console.debug('Scheduled seek in', seekTimeout / 1000.0, 'seconds.');
        } else {
            callback();
            console.debug('SyncPlay scheduleSeek: now.');
        }
    }

    /**
     * Clears the current scheduled command.
     */
    clearScheduledCommand() {
        clearTimeout(this.scheduledCommandTimeout);
        clearTimeout(this.syncTimeout);

        this.syncEnabled = false;
        this.pauseAtTicks = null;
        const playerWrapper = this.manager.getPlayerWrapper();
        if (playerWrapper.hasPlaybackRate()) {
            playerWrapper.setPlaybackRate(1.0);
        }

        this.manager.clearSyncIcon();
    }

    /**
     * Unpauses the local player.
     */
    localUnpause() {
        // Ignore command when no player is active.
        if (!this.manager.isPlaybackActive()) {
            console.debug('SyncPlay localUnpause: no active player!');
            return;
        }

        const playerWrapper = this.manager.getPlayerWrapper();
        return playerWrapper.localUnpause();
    }

    /**
     * Pauses the local player.
     */
    localPause() {
        // Ignore command when no player is active.
        if (!this.manager.isPlaybackActive()) {
            console.debug('SyncPlay localPause: no active player!');
            return;
        }

        const playerWrapper = this.manager.getPlayerWrapper();
        return playerWrapper.localPause();
    }

    /**
     * Seeks the local player.
     */
    localSeek(positionTicks) {
        // Ignore command when no player is active.
        if (!this.manager.isPlaybackActive()) {
            console.debug('SyncPlay localSeek: no active player!');
            return;
        }

        const playerWrapper = this.manager.getPlayerWrapper();
        return playerWrapper.localSeek(positionTicks);
    }

    /**
     * Stops the local player.
     */
    localStop() {
        // Ignore command when no player is active.
        if (!this.manager.isPlaybackActive()) {
            console.debug('SyncPlay localStop: no active player!');
            return;
        }

        const playerWrapper = this.manager.getPlayerWrapper();
        return playerWrapper.localStop();
    }

    /**
     * Whether to play on from here instead of jumping to the group.
     * @param {number} behindTicks How far behind this player is.
     * @returns {boolean} _true_ if nothing should be skipped.
     */
    canStayBehind(behindTicks) {
        if (this.behindMode === 'ShowOnly') return true;
        const behindMillis = behindTicks / Helper.TicksPerMillisecond;
        if (this.behindMode === 'CatchUp') return behindMillis > -LATE_START_DISTANCE;
        return Math.abs(behindMillis) < LATE_START_DISTANCE;
    }

    /**
     * Plays a little faster or slower until this player is with the group again.
     * @param {number} behindMillis How far behind this player is, in milliseconds.
     */
    keepUp(behindMillis) {
        const playerWrapper = this.manager.getPlayerWrapper();
        if (this.behindMode === 'ShowOnly') {
            this.setRate(playerWrapper, 1);
            return;
        }

        const speedSteps = playerWrapper.getSpeedSteps?.() ?? 'fine';
        if (speedSteps !== 'fine') {
            this.keepUpRoughly(playerWrapper, behindMillis, speedSteps);
            return;
        }

        const isTooFar = behindMillis < -JUMP_DISTANCE || (this.behindMode === 'PauseEveryone' && behindMillis > JUMP_DISTANCE);
        if (isTooFar && Date.now() - this.lastJump > JUMP_PAUSE) {
            this.jumpToGroup();
            return;
        }

        this.setRate(playerWrapper, getCatchUpRate(behindMillis, playerWrapper.getPlaybackRate(), this.getBufferedSeconds(playerWrapper)));
    }

    /**
     * Players of video sites know only a few speeds or none, so they are allowed to be a little further apart.
     * @param {Object} playerWrapper The player.
     * @param {number} behindMillis How far behind the group the player is, negative when ahead.
     * @param {string} speedSteps Whether there are 'coarse' steps or 'none'.
     */
    keepUpRoughly(playerWrapper, behindMillis, speedSteps) {
        const maxDistance = speedSteps === 'none' ? ROUGH_JUMP_DISTANCE : COARSE_JUMP_DISTANCE;
        const isTooFar = Math.abs(behindMillis) > maxDistance && (this.behindMode === 'PauseEveryone' || behindMillis < 0 || speedSteps === 'none');
        if (isTooFar && Date.now() - this.lastJump > ROUGH_JUMP_PAUSE) {
            this.jumpToGroup();
            return;
        }

        if (speedSteps === 'coarse') this.setRate(playerWrapper, getCoarseRate(behindMillis, playerWrapper.getPlaybackRate()));
    }

    /**
     * Gets how much is loaded ahead of the picture.
     * @param {Object} playerWrapper The player.
     * @returns {number} The seconds.
     */
    getBufferedSeconds(playerWrapper) {
        return playerWrapper.getBufferedSeconds?.() ?? getBufferedSeconds(document.querySelector('.htmlvideoplayer'));
    }

    /**
     * Keeps playing after the group paused, until this player is there too.
     * @param {number} currentPosition The position of this player, in milliseconds.
     */
    playUntilPause(currentPosition) {
        const positionTicks = this.pauseAtTicks;
        const behindMillis = positionTicks / Helper.TicksPerMillisecond - currentPosition;
        if (behindMillis > 0) {
            const playerWrapper = this.manager.getPlayerWrapper();
            const rate = playerWrapper.getPlaybackRate();
            this.setRate(playerWrapper, playerWrapper.getSpeedSteps?.() === 'coarse' ?
                getCoarseRate(behindMillis, rate) :
                getCatchUpRate(behindMillis, rate, this.getBufferedSeconds(playerWrapper)));
            return;
        }

        this.pauseAtTicks = null;
        this.setRate(this.manager.getPlayerWrapper(), 1);
        this.localPause();
        this.localSeek(positionTicks);
    }

    /**
     * Skips to where the group is.
     */
    jumpToGroup() {
        const position = this.getGroupPosition();
        if (position === null) return;
        this.lastJump = Date.now();
        this.setRate(this.manager.getPlayerWrapper(), 1);
        this.localSeek(Math.round(position * Helper.TicksPerMillisecond));
    }

    /**
     * Gets where the group is supposed to be right now.
     * @returns {number|null} The position in milliseconds, or null when nothing is playing.
     */
    getGroupPosition() {
        const { lastCommand } = this;
        if (!lastCommand || lastCommand.PlaylistItemId !== this.manager.getQueueCore().getCurrentPlaylistItemId()) return null;
        const start = lastCommand.PositionTicks / Helper.TicksPerMillisecond;
        if (lastCommand.Command !== 'Unpause') return start;
        return Math.max(this.estimateCurrentTicks(lastCommand.PositionTicks, lastCommand.When) / Helper.TicksPerMillisecond, start);
    }

    /**
     * Sets the playback rate, only when it is a new one. Some players hiccup every time.
     * @param {Object} playerWrapper The player.
     * @param {number} rate The rate.
     */
    setRate(playerWrapper, rate) {
        if (playerWrapper.hasPlaybackRate() && playerWrapper.getPlaybackRate() !== rate) {
            playerWrapper.setPlaybackRate(rate);
        }
    }

    /**
     * Estimates current value for ticks given a past state.
     * @param {number} ticks The value of the ticks.
     * @param {Date} when The point in time for the value of the ticks.
     * @param {Date} currentTime The current time, optional.
     */
    estimateCurrentTicks(ticks, when, currentTime = new Date()) {
        const remoteTime = this.timeSyncCore.localDateToRemote(currentTime);
        return ticks + (remoteTime.getTime() - when.getTime()) * Helper.TicksPerMillisecond;
    }

    /**
     * Attempts to sync playback time with estimated server time (or selected device for time sync).
     *
     * When sync is enabled, the following will be checked:
     *  - check if local playback time is close enough to the server playback time;
     *  - playback diff (distance from estimated server playback time) is aligned with selected device for time sync.
     * If playback diff exceeds some set thresholds, then a playback time sync will be attempted.
     * Two strategies of syncing are available:
     * - SpeedToSync: speeds up the media for some time to catch up (default is one second)
     * - SkipToSync: seeks the media to the estimated correct time
     * SpeedToSync aims to reduce the delay as much as possible, whereas SkipToSync is less pretentious.
     * @param {Object} timeUpdateData The time update data that contains the current time as date and the current position in milliseconds.
     */
    syncPlaybackTime(timeUpdateData) {
        // See comments in constants section for more info.
        const syncMethodThreshold = this.maxDelaySpeedToSync;
        let speedToSyncTime = this.speedToSyncDuration;

        // Ignore sync when no player is active.
        if (!this.manager.isPlaybackActive()) {
            console.debug('SyncPlay syncPlaybackTime: no active player!');
            return;
        }

        // Attempt to sync only when media is playing.
        const { lastCommand } = this;

        if (!lastCommand || lastCommand.Command !== 'Unpause' || this.isBuffering()) return;

        // Avoid spoilers by making sure that command item matches current playlist item.
        // This check is needed when switching from one item to another.
        const queueCore = this.manager.getQueueCore();
        const currentPlaylistItem = queueCore.getCurrentPlaylistItemId();
        if (lastCommand.PlaylistItemId !== currentPlaylistItem) return;

        const { currentTime, currentPosition } = timeUpdateData;

        // Get current PositionTicks.
        const currentPositionTicks = currentPosition * Helper.TicksPerMillisecond;

        // Estimate PositionTicks on server.
        const serverPositionTicks = this.estimateCurrentTicks(lastCommand.PositionTicks, lastCommand.When, currentTime);

        // Measure delay that needs to be recovered.
        // Diff might be caused by the player internally starting the playback.
        const diffMillis = (serverPositionTicks - currentPositionTicks) / Helper.TicksPerMillisecond;

        // Notify update for playback sync.
        this.playbackDiffMillis = diffMillis;
        Events.trigger(this.manager, 'playback-diff', [this.playbackDiffMillis]);

        if (!this.enableSyncCorrection) {
            if (this.syncEnabled) this.keepUp(diffMillis);
            return;
        }

        // Avoid overloading the browser.
        const elapsed = currentTime - this.lastSyncTime;
        if (elapsed < syncMethodThreshold / 2) return;

        this.lastSyncTime = currentTime;
        const playerWrapper = this.manager.getPlayerWrapper();

        if (this.syncEnabled && this.enableSyncCorrection) {
            const absDiffMillis = Math.abs(diffMillis);
            // TODO: SpeedToSync sounds bad on songs.
            // TODO: SpeedToSync is failing on Safari (Mojave); even if playbackRate is supported, some delay seems to exist.
            // TODO: both SpeedToSync and SpeedToSync seem to have a hard time keeping up on Android Chrome as well.
            if (playerWrapper.hasPlaybackRate() && this.useSpeedToSync && absDiffMillis >= this.minDelaySpeedToSync && absDiffMillis < this.maxDelaySpeedToSync) {
                // Fix negative speed when client is ahead of time more than speedToSyncTime.
                const MinSpeed = 0.2;
                if (diffMillis <= -speedToSyncTime * MinSpeed) {
                    speedToSyncTime = Math.abs(diffMillis) / (1.0 - MinSpeed);
                }

                // SpeedToSync strategy.
                const speed = 1 + diffMillis / speedToSyncTime;

                if (speed <= 0) {
                    console.error('SyncPlay error: speed should not be negative!', speed, diffMillis, speedToSyncTime);
                }

                playerWrapper.setPlaybackRate(speed);
                this.syncEnabled = false;
                this.syncAttempts++;
                this.manager.showSyncIcon(`SpeedToSync (x${speed.toFixed(2)})`);

                this.syncTimeout = setTimeout(() => {
                    playerWrapper.setPlaybackRate(1.0);
                    this.syncEnabled = true;
                    this.manager.clearSyncIcon();
                }, speedToSyncTime);

                console.log('SyncPlay SpeedToSync', speed);
            } else if (this.useSkipToSync && absDiffMillis >= this.minDelaySkipToSync) {
                // SkipToSync strategy.
                this.localSeek(serverPositionTicks);
                this.syncEnabled = false;
                this.syncAttempts++;
                this.manager.showSyncIcon(`SkipToSync (${this.syncAttempts})`);

                this.syncTimeout = setTimeout(() => {
                    this.syncEnabled = true;
                    this.manager.clearSyncIcon();
                }, syncMethodThreshold / 2);

                console.log('SyncPlay SkipToSync', serverPositionTicks);
            } else {
                // Playback is synced.
                if (this.syncAttempts > 0) {
                    console.debug('Playback has been synced after', this.syncAttempts, 'attempts.');
                }
                this.syncAttempts = 0;
            }
        }
    }
}

export default PlaybackCore;
