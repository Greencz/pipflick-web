import { describe, expect, it, vi } from 'vitest';

import type { SavedList } from './types';
import { getListName, getSaveableItem } from './utils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, ...values: string[]) => [ key, ...values ].join(' ') } }));

const list = (names: string[], Name?: string): SavedList => ({
    Id: 'a', Name, IsOwner: true, ItemIds: [], Wishes: [], Members: names.map(i => ({ UserId: i, Name: i, IsOwner: false }))
});

describe('lists', () => {
    it('are called after the people in them', () => {
        expect(getListName(list([ 'me', 'Anna' ]), 'me')).toBe('ListWith Anna');
        expect(getListName(list([ 'me' ]), 'me')).toBe('ListMine');
        expect(getListName(list([ 'me', 'Anna' ], 'Scary'), 'me')).toBe('Scary');
    });

    it('hold films and whole series', () => {
        expect(getSaveableItem({ Id: 'f', Type: 'Movie', Name: 'Charade' })).toEqual({ id: 'f', name: 'Charade' });
        expect(getSaveableItem({ Id: 'e', Type: 'Episode', Name: 'Pilot', SeriesId: 's', SeriesName: 'Show' })).toEqual({ id: 's', name: 'Show' });
        expect(getSaveableItem({ Id: 'p', Type: 'Person', Name: 'Cary Grant' })).toBeNull();
    });
});
