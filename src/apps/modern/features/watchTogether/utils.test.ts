import { describe, expect, it, vi } from 'vitest';

import type { WatchGroup } from './types';
import { findNewlyLive, getGroupName } from './utils';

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
