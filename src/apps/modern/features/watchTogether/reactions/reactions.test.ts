import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearReactions, getReactions, MAX_SENT, receiveReaction, sendReaction, SENT_PERIOD_MS, setReactionsOn, SHOW_MS } from './reactions';
import type { ReactionKind } from './types';

const getShown = () => getReactions().shown.map(i => `${i.userId}: ${i.sent.map(sent => sent.kind).join(' ')}`);

describe('reactions', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        setReactionsOn(true);
    });

    afterEach(() => {
        vi.runAllTimers();
        clearReactions();
        vi.useRealTimers();
    });

    it('go away by themselves, a while after the last one of that person', () => {
        receiveReaction({ UserId: 'anna', Reaction: 'Laugh' });
        vi.advanceTimersByTime(SHOW_MS - 1);
        receiveReaction({ UserId: 'anna', Reaction: 'Love' });
        receiveReaction({ UserId: 'ben', Reaction: 'Wow' });
        expect(getShown()).toEqual([ 'anna: Laugh Love', 'ben: Wow' ]);
        vi.advanceTimersByTime(SHOW_MS - 1);
        expect(getShown()).toHaveLength(2);
        vi.advanceTimersByTime(1);
        expect(getShown()).toEqual([]);
    });

    it('do not take more room when somebody sends a lot', () => {
        for (const kind of [ 'Laugh', 'Laugh', 'Sad', 'Clap', 'Love' ] as const) receiveReaction({ UserId: 'anna', Reaction: kind });
        expect(getShown()).toEqual([ 'anna: Sad Clap Love' ]);
    });

    it('are not shown to somebody who does not want them', () => {
        receiveReaction({ UserId: 'anna', Reaction: 'Laugh' });
        setReactionsOn(false);
        expect(getShown()).toEqual([]);
        receiveReaction({ UserId: 'anna', Reaction: 'Laugh' });
        expect(getShown()).toEqual([]);
        expect(localStorage.getItem('watchTogetherReactions')).toBe('false');
    });

    it('leaves out what only a newer server knows', () => {
        receiveReaction({ UserId: 'anna', Reaction: 'Popcorn' as ReactionKind });
        expect(getShown()).toEqual([]);
    });

    it('can only be sent so often', async () => {
        const send = vi.fn().mockResolvedValue(undefined);
        for (let i = 0; i < MAX_SENT + 3; i++) await sendReaction('Clap', send);
        expect(send).toHaveBeenCalledTimes(MAX_SENT);
        expect(getReactions().isResting).toBe(true);
        vi.advanceTimersByTime(SENT_PERIOD_MS);
        expect(getReactions().isResting).toBe(false);
        expect(await sendReaction('Clap', send)).toBe(true);
    });

    it('wait when the server says that it was too much', async () => {
        const send = vi.fn().mockRejectedValue({ response: { status: 429 } });
        expect(await sendReaction('Clap', send)).toBe(false);
        expect(getReactions().isResting).toBe(true);
        vi.advanceTimersByTime(SENT_PERIOD_MS);
        await expect(sendReaction('Clap', vi.fn().mockRejectedValue(new Error('offline')))).rejects.toThrow('offline');
    });
});
