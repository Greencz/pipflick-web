import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const writing = vi.hoisted(() => ({ isWriting: true, isAtPlayer: false }));
vi.mock('scripts/writing', () => ({
    isWriting: () => writing.isWriting,
    isAtPlayer: () => writing.isAtPlayer,
    finishWriting: () => {
        writing.isWriting = false;
    }
}));
vi.mock('./links/hooks', () => ({ getSyncPlayManager: vi.fn() }));
vi.mock('./presence', () => ({ presence: { reportWriting: vi.fn() } }));

import Events from 'utils/events';

import { heldStart } from './heldStart';
import { presence } from './presence';

const setIgnoreWait = vi.fn().mockResolvedValue(undefined);
const queue = {
    holdBack: null as null | (() => boolean),
    startPlayback: vi.fn(),
    getCurrentItem: () => ({ Id: 'film', Name: 'Charade' }),
    isPlaylistEmpty: () => false,
    getLastUpdateTime: () => 1000,
    getGroupMillis: () => 5000
};
let command: { Command: string, EmittedAt: Date } | null = null;
const manager = {
    getQueueCore: () => queue,
    getApiClient: () => ({ requestSyncPlaySetIgnoreWait: setIgnoreWait }),
    getLastPlaybackCommand: () => command,
    isSyncPlayEnabled: () => true,
    isPlaying: () => true
};

describe('heldStart', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        Object.assign(writing, { isWriting: true, isAtPlayer: false });
        command = null;
        heldStart.start(manager as never);
    });
    afterEach(() => {
        heldStart.drop();
        vi.useRealTimers();
    });

    it('lets the film open where nobody writes, and in the player', () => {
        writing.isWriting = false;
        expect(queue.holdBack!()).toBe(false);
        Object.assign(writing, { isWriting: true, isAtPlayer: true });
        expect(queue.holdBack!()).toBe(false);
        expect(setIgnoreWait).not.toHaveBeenCalled();
    });

    it('waits, tells the group to go on and why, and opens after the last word', () => {
        expect(queue.holdBack!()).toBe(true);
        expect(heldStart.getItem()?.Name).toBe('Charade');
        expect(setIgnoreWait).toHaveBeenLastCalledWith({ IgnoreWait: true });
        vi.advanceTimersByTime(4500);
        expect(presence.reportWriting).toHaveBeenCalledTimes(3);
        expect(queue.startPlayback).not.toHaveBeenCalled();
        writing.isWriting = false;
        vi.advanceTimersByTime(500);
        expect(queue.startPlayback).toHaveBeenCalledOnce();
        expect(setIgnoreWait).toHaveBeenLastCalledWith({ IgnoreWait: false });
        expect(heldStart.getItem()).toBeUndefined();
    });

    it('opens at once with the button', () => {
        queue.holdBack!();
        heldStart.openNow();
        expect(queue.startPlayback).toHaveBeenCalledOnce();
    });

    it('forgets it when the group stops or this device leaves', () => {
        queue.holdBack!();
        command = { Command: 'Stop', EmittedAt: new Date(2000) };
        vi.advanceTimersByTime(300);
        expect(heldStart.getItem()).toBeUndefined();
        command = null;
        queue.holdBack!();
        Events.trigger(manager, 'enabled', [ false ]);
        writing.isWriting = false;
        vi.advanceTimersByTime(5000);
        expect(queue.startPlayback).not.toHaveBeenCalled();
    });
});
