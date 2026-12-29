import { describe, expect, it } from 'vitest';

import type { WatchGroup } from '../types';
import { getLeaders, getSilent, setVote } from './rules';
import type { WatchSuggestion } from './types';

const suggestion = (id: string, votedBy: string[], more: Partial<WatchSuggestion> = {}): WatchSuggestion => ({
    Id: id, Pick: { Name: id }, SuggestedBy: 'anna', VotedBy: votedBy, CanWin: true, IsLeading: false, IsWinner: false, ...more
});

describe('setVote', () => {
    it('counts at once who leads', () => {
        const before = [ suggestion('a', [ 'anna' ], { IsLeading: true }), suggestion('b', [ 'ben' ], { IsLeading: true }) ];
        const after = setVote(before, 'b', 'anna', true);
        expect(after.map(i => i.IsLeading)).toEqual([ false, true ]);
        expect(after[1].VotedBy).toEqual([ 'ben', 'anna' ]);
        expect(setVote(after, 'b', 'anna', false).map(i => i.IsLeading)).toEqual([ true, true ]);
    });

    it('leads nowhere without votes', () => {
        expect(setVote([ suggestion('a', [ 'anna' ], { IsLeading: true }) ], 'a', 'anna', false)[0].IsLeading).toBe(false);
    });

    it('leaves out what somebody may not watch', () => {
        const after = setVote([ suggestion('a', [ 'ben', 'carl' ], { CanWin: false }), suggestion('b', []) ], 'b', 'anna', true);
        expect(after.map(i => i.IsLeading)).toEqual([ false, true ]);
    });
});

describe('getLeaders', () => {
    it('is the decision once there is one', () => {
        const tie = [ suggestion('a', [], { IsLeading: true }), suggestion('b', [], { IsLeading: true }) ];
        expect(getLeaders(tie)).toHaveLength(2);
        expect(getLeaders([ tie[0], { ...tie[1], IsWinner: true } ]).map(i => i.Id)).toEqual([ 'b' ]);
    });
});

describe('getSilent', () => {
    it('names those who can vote and did not', () => {
        const member = (name: string, isJoined = true) => ({ UserId: name, Name: name, Color: 0, IsJoined: isJoined, IsConnected: false });
        const group = { Members: [ member('anna'), member('ben'), member('carl'), member('dora', false) ] } as WatchGroup;
        expect(getSilent(group, [ suggestion('a', [ 'ben' ]) ], 'anna')).toEqual([ 'carl' ]);
    });
});
