import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./Settings', () => ({ getSetting: () => undefined }));

import Events from 'utils/events';

import PlaybackCore from './PlaybackCore';

const NOW = Date.UTC(2026, 11, 29, 9, 40, 0);
const TICKS_PER_SECOND = 10000000;

const command = (name: string, seconds: number, secondsAgo: number) => ({
    Command: name,
    When: new Date(NOW - secondsAgo * 1000),
    PositionTicks: seconds * TICKS_PER_SECOND,
    PlaylistItemId: 'film'
});

describe('commands from before the connection dropped', () => {
    const localSeek = vi.fn();
    const localPause = vi.fn();
    const requestSyncPlayReady = vi.fn();
    let manager: object;
    let core: InstanceType<typeof PlaybackCore>;

    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        vi.clearAllMocks();
        manager = {
            getTimeSyncCore: () => ({ remoteDateToLocal: (date: Date) => date, localDateToRemote: (date: Date) => date }),
            getQueueCore: () => ({ getCurrentPlaylistItemId: () => 'film' }),
            getPlayerWrapper: () => ({
                currentTime: () => 82000,
                isPlaying: () => true,
                hasPlaybackRate: () => false,
                localSeek,
                localPause,
                localUnpause: vi.fn()
            }),
            getApiClient: () => ({ requestSyncPlayReady }),
            isRemote: () => false,
            isPlaybackActive: () => true,
            clearSyncIcon: vi.fn()
        };
        core = new PlaybackCore();
        core.init(manager as Parameters<typeof core.init>[0]);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const settle = () => vi.advanceTimersByTimeAsync(31000);

    it('jump the film as long as this device is in the group', async () => {
        await core.applyCommand(command('Unpause', 100, 50));
        Events.trigger(manager, 'unpause');
        await settle();
        expect(localSeek).toHaveBeenCalledOnce();
    });

    it('do not jump the film that opens after coming back', async () => {
        await core.applyCommand(command('Unpause', 100, 50));
        core.leaveGroup();
        Events.trigger(manager, 'unpause');
        await settle();
        expect(localSeek).not.toHaveBeenCalled();
    });

    it('do not pause it or report it as ready either', async () => {
        await core.applyCommand(command('Seek', 100, 80));
        localSeek.mockClear();
        core.leaveGroup();
        Events.trigger(manager, 'ready');
        await settle();
        expect(localPause).not.toHaveBeenCalled();
        expect(requestSyncPlayReady).not.toHaveBeenCalled();
        expect(localSeek).not.toHaveBeenCalled();
    });

    it('do not play it at the hour of a group that was left', async () => {
        const unpause = vi.spyOn(core, 'localUnpause').mockImplementation(() => undefined);
        await core.applyCommand(command('Unpause', 82, -2));
        core.leaveGroup();
        await settle();
        expect(unpause).not.toHaveBeenCalled();
    });
});
