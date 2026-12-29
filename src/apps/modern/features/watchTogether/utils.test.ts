import { describe, expect, it, vi } from 'vitest';

import type { Presence, WatchGroup } from './types';
import { findGroupOf, findNewlyLive, getGroupName, getPeople, getStartLabel, isInvitationCurrent, mergeMessages } from './utils';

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

describe('isInvitationCurrent', () => {
    const invitation = (values: Partial<WatchGroup> = {}) => group({ IsJoined: false, ...values });

    it('leaves an old invitation to an empty group to the window', () => {
        expect(isInvitationCurrent(invitation(), 'me')).toBe(false);
        expect(isInvitationCurrent(invitation({ ItemId: 'film', ItemName: 'Charade' }), 'me')).toBe(false);
    });

    it('shows a new one, although the one who asked is not there', () => {
        expect(isInvitationCurrent(invitation({ IsNewInvitation: true }), 'me')).toBe(true);
    });

    it('shows an old one while somebody is there or something is planned', () => {
        expect(isInvitationCurrent(invitation({ Members: live.Members }), 'me')).toBe(true);
        expect(isInvitationCurrent(invitation({ Plan: { StartsAt: '2026-12-30T19:00:00Z' } as WatchGroup['Plan'] }), 'me')).toBe(true);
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

describe('getPeople', () => {
    const status = (userId: string, values: Partial<Presence> = {}): Presence => ({
        key: userId, userId, isMe: userId === 'me', behindSeconds: 0, progress: 0.5, isStalled: false, isSilent: false, reason: 'None', ...values
    });
    const waiting = group({ Members: [ person('me', true), { ...person('Anna', true), IsWaitedFor: true }, person('Ben', true) ] });
    const waitedFor = (...args: Parameters<typeof getPeople>) => getPeople(...args).filter(i => i.isWaitedFor).map(i => i.name);

    it('names who the group waits for, also without a connection', () => {
        const people = [ status('me'), status('Anna', { isSilent: true }), status('Ben') ];
        expect(waitedFor(people, waiting, true, 'me')).toEqual([ 'Anna' ]);
        // The film goes on, and the answer of the server is old
        expect(waitedFor(people, waiting, false, 'me')).toEqual([]);
        // This device lost the connection itself
        expect(waitedFor([ status('me', { isSilent: true }), status('Anna') ], waiting, true, 'me')).toEqual([]);
    });

    it('names somebody who came back and has not said anything yet', () => {
        expect(waitedFor([ status('me'), status('Ben') ], waiting, true, 'me')).toEqual([ 'Anna' ]);
        expect(getPeople([ status('me'), status('Ben') ], waiting, false, 'me')).toHaveLength(2);
    });

    it('leaves out who is not in the film', () => {
        const left = group({ Members: [ person('me', true), person('Anna') ] });
        expect(getPeople([ status('me'), status('Anna') ], left, true, 'me').map(i => i.name)).toEqual([ 'me' ]);
    });
});
