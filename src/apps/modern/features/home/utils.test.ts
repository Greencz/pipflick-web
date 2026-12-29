import { describe, expect, it, vi } from 'vitest';

import type { SavedList } from '../social/types';
import type { WatchGroup } from '../watchTogether/types';

import { getHomeGroups, getHomeLists, mergeContinueWatching } from './utils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));

const me = { UserId: 'me', Name: 'Me', Color: 0, IsJoined: true, IsConnected: false };
const anna = { UserId: 'anna', Name: 'Anna', Color: 1, IsJoined: true, IsConnected: false };
const group = (Id: string, changes: Partial<WatchGroup> = {}): WatchGroup => ({
    Id, BehindMode: 'PauseEveryone', IsJoined: true, Members: [ me, anna ], ItemId: 'film', ItemName: 'Film', PositionTicks: 0, RunTimeTicks: 1, IsLive: false, IsPaused: false, ...changes
} as WatchGroup);

describe('getHomeGroups', () => {
    it('puts groups that are watching first', () => {
        const live = group('b', { IsLive: true, Members: [ me, { ...anna, IsConnected: true } ] });
        expect(getHomeGroups([ group('a'), live ], 'me').map(i => i.Id)).toEqual([ 'b', 'a' ]);
    });

    it('leaves out invitations, empty groups and groups without a film', () => {
        const groups = [ group('a', { IsJoined: false }), group('b', { Members: [ me ] }), group('c', { ItemId: null }) ];
        expect(getHomeGroups(groups, 'me')).toEqual([]);
    });

    it('has groups that vote or plan, the next evening right after whoever is watching', () => {
        const plan = (StartsAt: string) => ({ ItemId: null, Plan: { StartsAt, CreatedBy: 'me', IsOpen: true, Coming: [], NotComing: [] } });
        const groups = [
            group('film'),
            group('votes', { ItemId: null, SuggestionCount: 2 }),
            group('later', plan('2027-01-03T19:00:00Z')),
            group('sooner', plan('2027-01-02T19:00:00Z')),
            group('live', { IsLive: true, Members: [ me, { ...anna, IsConnected: true } ] })
        ];
        const shown = getHomeGroups(groups, 'me').map(i => i.Id);
        expect(shown.slice(0, 3)).toEqual([ 'live', 'sooner', 'later' ]);
        expect(getHomeGroups(groups.slice(0, 2), 'me').map(i => i.Id)).toEqual([ 'film', 'votes' ]);
    });
});

describe('getHomeLists', () => {
    it('only has shared lists with something in them', () => {
        const list = (Id: string, people: number, ItemIds: string[]) => ({ Id, IsOwner: true, ItemIds, Members: Array.from({ length: people }, () => ({ UserId: '', Name: '', IsOwner: false })) } as SavedList);
        expect(getHomeLists([ list('own', 1, [ 'x' ]), list('empty', 2, []), list('shared', 2, [ 'x' ]) ]).map(i => i.Id)).toEqual([ 'shared' ]);
    });
});

describe('mergeContinueWatching', () => {
    it('adds the next episodes after what was started', () => {
        const merged = mergeContinueWatching([ { Id: 'film' } ], [ { Id: 'e2', SeriesId: 's' } ]);
        expect(merged.map(i => i.Id)).toEqual([ 'film', 'e2' ]);
    });

    it('shows a series only once', () => {
        const merged = mergeContinueWatching([ { Id: 'e1', SeriesId: 's' } ], [ { Id: 'e2', SeriesId: 's' }, { Id: 'e1' }, { Id: 'x1', SeriesId: 'x' } ]);
        expect(merged.map(i => i.Id)).toEqual([ 'e1', 'x1' ]);
    });
});
