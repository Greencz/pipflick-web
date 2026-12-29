import { describe, expect, it } from 'vitest';

import { findFollowing } from './nextEpisode';

const EPISODES = [ 'one', 'two', 'three' ].map(Id => ({ Id }));

describe('the next episode for the group', () => {
    it('follows on the last one that is in the queue', () => {
        expect(findFollowing(EPISODES, [ 'film', 'one', 'two' ])).toEqual({ isInQueue: true, episode: { Id: 'three' } });
    });

    it('is nothing after the last one', () => {
        expect(findFollowing(EPISODES, [ 'three' ])).toEqual({ isInQueue: true, episode: undefined });
    });

    it('is open while nothing of the series is in the queue', () => {
        expect(findFollowing(EPISODES, [ 'film' ])).toEqual({ isInQueue: false, episode: undefined });
    });
});
