import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetPause, getPause, notePause } from './pause';

describe('who paused', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        forgetPause();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('is new for a moment and stays known until it plays on', () => {
        notePause('Paused', 'Pause', 'ben');
        expect(getPause()).toEqual({ userId: 'ben', isNew: true });
        vi.advanceTimersByTime(6000);
        expect(getPause()).toEqual({ userId: 'ben', isNew: false });
        notePause('Playing', 'Unpause', 'ada');
        expect(getPause().userId).toBeUndefined();
    });

    it('survives a jump while it is paused', () => {
        notePause('Paused', 'Pause', 'ben');
        notePause('Waiting', 'Seek', 'ada');
        notePause('Paused', 'Ready', 'ada');
        expect(getPause().userId).toBe('ben');
    });

    it('counts a pause while the group waits, and a start that has to wait', () => {
        notePause('Waiting', 'Buffer', 'ada');
        expect(getPause().userId).toBeUndefined();
        notePause('Waiting', 'Pause', 'ben');
        expect(getPause().userId).toBe('ben');
        notePause('Waiting', 'Unpause', 'ada');
        expect(getPause().userId).toBeUndefined();
    });

    it('says that it stood still already, to whoever comes later', () => {
        notePause('Waiting', 'Buffer', 'ada');
        notePause('Paused', 'Ready', 'ada');
        expect(getPause()).toEqual({ isOlder: true, isNew: true });
        notePause('Paused', 'Pause', 'ben');
        expect(getPause().userId).toBe('ben');
    });

    it('blames nobody when an older server does not say who it was', () => {
        notePause('Paused', 'Pause');
        expect(getPause()).toEqual({ isNew: false });
    });
});
