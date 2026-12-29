import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('components/toast/toast', () => ({ default: vi.fn() }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('utils/jellyfin-apiclient/getItems', () => ({ getItems: vi.fn() }));

import Events from 'utils/events';

import QueueCore from './QueueCore';

const NOW = Date.UTC(2026, 11, 28, 20, 0, 0);
const MINUTE = 60_000;
const TICKS = 10_000;

/** Joins a group and returns where its film of 100 minutes starts, in minutes. */
const getStart = async (queue: { StartMinutes: number; ChosenMinutesAgo: number; IsPlaying: boolean }, command?: object) => {
    const localPlay = vi.fn().mockResolvedValue(undefined);
    const core = new QueueCore();
    core.manager = {
        isFollowingGroupPlayback: () => true,
        getLastPlaybackCommand: () => command ?? null,
        getPlaybackCore: () => ({
            estimateCurrentTicks: (ticks: number, when: Date) => ticks + (Date.now() - when.getTime()) * TICKS
        }),
        getPlayerWrapper: () => ({ isPlaybackActive: () => false, localPlay })
    } as never;
    core.scheduleReadyRequestOnPlaybackStart = vi.fn();
    Object.assign(core, {
        receivedAt: NOW,
        playlist: [ { Id: 'film', PlaylistItemId: 'entry', RunTimeTicks: 100 * MINUTE * TICKS } ],
        lastPlayQueueUpdate: {
            Playlist: [ { ItemId: 'film', PlaylistItemId: 'entry' } ],
            PlayingItemIndex: 0,
            LastUpdate: new Date(NOW - queue.ChosenMinutesAgo * MINUTE),
            StartPositionTicks: queue.StartMinutes * MINUTE * TICKS,
            IsPlaying: queue.IsPlaying
        }
    });

    await core.startPlayback({ serverInfo: () => ({ Id: 'server' }) });
    expect(localPlay).toHaveBeenCalledOnce();
    return localPlay.mock.calls[0][0].startPositionTicks / TICKS / MINUTE;
};

describe('startPlayback', () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('starts where the group is when joining after the middle of a film', async () => {
        expect(await getStart({ StartMinutes: 70, ChosenMinutesAgo: 70, IsPlaying: false })).toBe(70);
    });

    it('starts where the group is when the film has been paused for long', async () => {
        expect(await getStart({ StartMinutes: 30, ChosenMinutesAgo: 240, IsPlaying: false })).toBe(30);
    });

    it('goes on from the last command while the group plays', async () => {
        const When = new Date(NOW - 5 * MINUTE);
        expect(await getStart({ StartMinutes: 0, ChosenMinutesAgo: 60, IsPlaying: true }, {
            Command: 'Unpause', PlaylistItemId: 'entry', PositionTicks: 40 * MINUTE * TICKS, When, EmittedAt: When
        })).toBe(45);
    });

    it('stays at the last command while the group is paused', async () => {
        const When = new Date(NOW - 80 * MINUTE);
        expect(await getStart({ StartMinutes: 0, ChosenMinutesAgo: 90, IsPlaying: false }, {
            Command: 'Pause', PlaylistItemId: 'entry', PositionTicks: 40 * MINUTE * TICKS, When, EmittedAt: When
        })).toBe(40);
    });
});

describe('two starts one after the other', () => {
    const makeCore = () => {
        const core = new QueueCore();
        const localPlay = vi.fn().mockResolvedValue(undefined);
        const requestSyncPlayReady = vi.fn();
        const apiClient = { serverInfo: () => ({ Id: 'server' }), requestSyncPlayReady };
        const manager = {
            isFollowingGroupPlayback: () => true,
            isSyncPlayEnabled: () => true,
            isRemote: () => false,
            getApiClient: () => apiClient,
            getLastPlaybackCommand: () => null,
            haltGroupPlayback: vi.fn(),
            timeSyncCore: { localDateToRemote: (date: Date) => date },
            getPlayerWrapper: () => ({
                isPlaybackActive: () => false, isPlaying: () => true, currentTime: () => 0, localPause: vi.fn(), localPlay
            })
        };
        core.manager = manager as never;
        const setQueue = (id: string, minute: number) => Object.assign(core, {
            playlist: [ { Id: id, PlaylistItemId: `entry-${id}` } ],
            lastPlayQueueUpdate: { Playlist: [ { ItemId: id, PlaylistItemId: `entry-${id}` } ], PlayingItemIndex: 0, LastUpdate: new Date(NOW + minute * MINUTE), StartPositionTicks: 0 }
        });
        return { core, manager, apiClient, localPlay, requestSyncPlayReady, setQueue };
    };

    it('answers the group once, for the newer one', async () => {
        const { core, manager, apiClient, localPlay, requestSyncPlayReady, setQueue } = makeCore();
        setQueue('old', 0);
        void core.startPlayback(apiClient);
        setQueue('new', 1);
        void core.startPlayback(apiClient);
        expect(localPlay).toHaveBeenCalledTimes(2);
        Events.trigger(manager, 'playbackstart');
        await vi.waitFor(() => expect(requestSyncPlayReady).toHaveBeenCalled());
        expect(requestSyncPlayReady).toHaveBeenCalledOnce();
        expect(requestSyncPlayReady.mock.calls[0][0].PlaylistItemId).toBe('entry-new');
        expect(core.isStarting).toBe(false);
    });

    it('does not open the old film while somebody here picks a new one', () => {
        const { core, apiClient, localPlay, setQueue } = makeCore();
        const end = core.startReplacing();
        setQueue('old', 0);
        void core.startPlayback(apiClient);
        expect(localPlay).not.toHaveBeenCalled();
        // The group could not be asked, so this one comes along after all
        end(false);
        expect(localPlay).toHaveBeenCalledOnce();
    });
});
