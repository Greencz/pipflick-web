import { describe, expect, it, vi } from 'vitest';

import type { WatchGroup } from './types';
import { findGroupOf, findNewlyLive, getGroupName, getStartLabel, mergeMessages } from './utils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key === 'WatchTogetherAnd' ? 'and' : key } }));

const person = (id: string, IsConnected = false) => ({ UserId: id, Name: id, Color: 0, IsJoined: true, IsConnected });
const group = (values: Partial<WatchGroup> = {}): WatchGroup => ({
    Id: 'g', BehindMode: 'PauseEveryone', IsJoined: true, Members: [ person('me'), person('Anna') ],
    PositionTicks: 0, RunTimeTicks: 0, IsLive: false, IsPaused: false, ...values
});
const live = { IsLive: true, ItemId: 'film', Members: [ person('me'), person('Anna', true) ] };

describe('getGroupName', () => {
    it('is called after the others', () => {
        expect(getGroupName(group(), 'me')).toBe('Anna');
        expect(getGroupName(group({ Members: [ person('me'), person('Anna'), person('Ben'), person('Carl') ] }), 'me')).toBe('Anna, Ben and Carl');
        expect(getGroupName(group({ Name: 'Friday' }), 'me')).toBe('Friday');
    });
});

describe('findNewlyLive', () => {
    it('finds a group that starts while the app is open', () => {
        expect(findNewlyLive([ group() ], [ group(live) ], 'me')).toHaveLength(1);
    });

    it('ignores what was already going on when the app opened', () => {
        expect(findNewlyLive(undefined, [ group(live) ], 'me')).toHaveLength(0);
        expect(findNewlyLive([ group(live) ], [ group({ ...live, IsPaused: true }) ], 'me')).toHaveLength(0);
    });

    it('notices the next film', () => {
        expect(findNewlyLive([ group(live) ], [ group({ ...live, ItemId: 'other' }) ], 'me')).toHaveLength(1);
    });

    it('ignores invitations and groups where only I am watching', () => {
        expect(findNewlyLive([ group() ], [ group({ ...live, IsJoined: false }) ], 'me')).toHaveLength(0);
        expect(findNewlyLive([ group() ], [ group({ ...live, Members: [ person('me', true), person('Anna') ] }) ], 'me')).toHaveLength(0);
    });
});

describe('mergeMessages', () => {
    const message = (Id: number) => ({ Id, UserId: 'u', Name: 'Anna', Text: `${Id}`, DateCreated: '' });

    it('keeps the order and drops doubles', () => {
        expect(mergeMessages([ message(3), message(5) ], [ message(4), message(5), message(1) ]).map(i => i.Id)).toEqual([ 1, 3, 4, 5 ]);
    });

    it('returns the same list when nothing is new', () => {
        const messages = [ message(1) ];
        expect(mergeMessages(messages, [ message(1) ])).toBe(messages);
    });
});

describe('findGroupOf', () => {
    const three = group({ Id: 'three', Members: [ person('me'), person('Anna'), person('Ben') ] });

    it('finds the group with exactly these people', () => {
        expect(findGroupOf([ three, group() ], [ 'Anna' ], 'me')?.Id).toBe('g');
        expect(findGroupOf([ group(), three ], [ 'Ben', 'Anna' ], 'me')?.Id).toBe('three');
        expect(findGroupOf([ group(), three ], [ 'Ben' ], 'me')).toBeUndefined();
        expect(findGroupOf([ group() ], [], 'me')).toBeUndefined();
    });
});

describe('getStartLabel', () => {
    const film = { id: 'film', name: 'Charade', serverId: 's', startPositionTicks: 0 };

    it('says what the button does', () => {
        expect(getStartLabel(group(), film, 'me')).toBe('WatchTogetherStart');
        expect(getStartLabel(group({ ItemId: 'film' }), undefined, 'me')).toBe('WatchTogetherContinue');
        expect(getStartLabel(group(live), undefined, 'me')).toBe('WatchTogetherJoin');
        expect(getStartLabel(group(), undefined, 'me')).toBeUndefined();
    });
});
