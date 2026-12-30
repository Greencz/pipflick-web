import { describe, expect, it } from 'vitest';

import { getShortList } from './shortList';

const list = (name: string, count: number) => Array.from({ length: count }, (_, i) => `${name}${i}`);

describe('the short list of languages', () => {
    it('shows the first of many, then all of the film', () => {
        const [ here, others ] = [ list('h', 36), list('o', 150) ];
        expect(getShortList(here, others, false)).toEqual({ here: list('h', 6), others: [], more: 36 });
        expect(getShortList(here, others, true)).toEqual({ here, others: [], more: 0 });
    });

    it('fills up a few with some to get', () => {
        const others = list('o', 150);
        expect(getShortList([ 'a', 'b' ], others, false)).toEqual({ here: [ 'a', 'b' ], others: list('o', 4), more: 152 });
        expect(getShortList([ 'a', 'b' ], others, true)).toEqual({ here: [ 'a', 'b' ], others, more: 0 });
        expect(getShortList(list('h', 7), others, false)).toEqual({ here: list('h', 7), others: [], more: 157 });
    });

    it('has no button without anything behind it', () => {
        expect(getShortList(list('h', 8), [], false).more).toBe(0);
        expect(getShortList([], list('o', 3), false)).toEqual({ here: [], others: list('o', 3), more: 0 });
    });
});
