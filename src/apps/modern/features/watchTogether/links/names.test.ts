import { describe, expect, it } from 'vitest';

import { findMeant, isName } from './names';

describe('isName', () => {
    it('knows a name from an address', () => {
        for (const name of [ 'Charade', ' Mr. Nobody ', 'S.W.A.T.', '2001: A Space Odyssey', 'Wall-E', 'What www. means' ]) expect(isName(name), name).toBe(true);
        for (const address of [ '', '  ', 'https://youtu.be/abc', 'youtube.com/watch?v=abc', 'www.vimeo.com', 'example.org' ]) expect(isName(address), address).toBe(false);
    });
});

describe('findMeant', () => {
    it('takes the only one, or the one with exactly that name', () => {
        const [ one, two ] = [ { Name: 'Charade' }, { Name: 'Charade 2' } ];
        expect(findMeant([ two ], 'char')).toBe(two);
        expect(findMeant([ one, two ], ' charade')).toBe(one);
        expect(findMeant([ one, two ], 'char')).toBeUndefined();
        expect(findMeant([ one, { ...one } ], 'Charade')).toBeUndefined();
        expect(findMeant([ { Name: 'Léon' }, two ], 'leon')?.Name).toBe('Léon');
        expect(findMeant([], 'Dune')).toBeUndefined();
    });
});
