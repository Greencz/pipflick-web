import { describe, expect, it } from 'vitest';

import { getHeroItems, MAX_HERO_ITEMS, MAX_RESUME_ITEMS } from './heroItems';

const item = (Id: string, extra = {}) => ({ Id, BackdropImageTags: [ 'tag' ], ...extra });
const ids = (items: { Id?: string }[]) => items.map(i => i.Id);

describe('getHeroItems', () => {
    it('puts what was being watched before new titles', () => {
        expect(ids(getHeroItems([ item('r1') ], [ item('n1'), item('n2') ]))).toEqual([ 'r1', 'n1', 'n2' ]);
    });

    it('shows a title once, also when it is both unfinished and new', () => {
        expect(ids(getHeroItems([ item('a') ], [ item('a'), item('b') ]))).toEqual([ 'a', 'b' ]);
        expect(ids(getHeroItems(
            [ item('e1', { SeriesId: 's' }), item('e2', { SeriesId: 's' }) ],
            [ item('s') ]
        ))).toEqual([ 'e1' ]);
    });

    it('skips titles without a wide picture, but accepts the picture of the series', () => {
        expect(ids(getHeroItems([], [
            { Id: 'none' },
            { Id: 'empty', BackdropImageTags: [] },
            { Id: 'episode', BackdropImageTags: [], ParentBackdropImageTags: [ 'tag' ] }
        ]))).toEqual([ 'episode' ]);
    });

    it('limits unfinished titles and the total', () => {
        const many = (prefix: string) => Array.from({ length: 10 }, (_, i) => item(prefix + i));
        const result = ids(getHeroItems(many('r'), many('n')));
        expect(result).toHaveLength(MAX_HERO_ITEMS);
        expect(result.filter(id => id?.startsWith('r'))).toHaveLength(MAX_RESUME_ITEMS);
    });

    it('returns nothing for an empty library', () => {
        expect(getHeroItems()).toEqual([]);
    });
});
