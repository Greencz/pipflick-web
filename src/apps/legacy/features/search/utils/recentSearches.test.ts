import { beforeEach, describe, expect, it } from 'vitest';

import { addRecentSearch, clearRecentSearches, getRecentSearches } from './recentSearches';

describe('recent searches', () => {
    beforeEach(() => localStorage.clear());

    it('keeps the newest first, each of them once', () => {
        addRecentSearch('a', 'girl');
        addRecentSearch('a', ' Charade ');
        addRecentSearch('a', 'GIRL');
        expect(getRecentSearches('a')).toEqual([ 'GIRL', 'Charade' ]);
    });

    it('keeps eight, and nothing too short', () => {
        for (let i = 10; i < 20; i++) addRecentSearch('a', `film ${i}`);
        addRecentSearch('a', 'x');
        expect(getRecentSearches('a')).toHaveLength(8);
        expect(getRecentSearches('a')[0]).toBe('film 19');
    });

    it('is only for the account that searched', () => {
        addRecentSearch('a', 'girl');
        addRecentSearch(undefined, 'girl');
        expect(getRecentSearches('b')).toEqual([]);
        clearRecentSearches('b');
        expect(getRecentSearches('a')).toEqual([ 'girl' ]);
        clearRecentSearches('a');
        expect(getRecentSearches('a')).toEqual([]);
    });

    it('does not mind what else is stored there', () => {
        localStorage.setItem('pipflick-searches-a', '{"no":1}');
        expect(getRecentSearches('a')).toEqual([]);
        localStorage.setItem('pipflick-searches-a', 'broken');
        expect(getRecentSearches('a')).toEqual([]);
        localStorage.setItem('pipflick-searches-a', '["girl",3,""]');
        expect(getRecentSearches('a')).toEqual([ 'girl' ]);
    });
});
