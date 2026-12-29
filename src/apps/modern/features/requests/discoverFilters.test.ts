import { beforeEach, describe, expect, it, vi } from 'vitest';

import { keepChoice, readChoice, readFilters, toQuery } from './discoverFilters';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key, getCurrentLocale: () => 'en-us' } }));

describe('discoverFilters', () => {
    beforeEach(() => localStorage.clear());

    it('reads only what it knows from the address', () => {
        expect(readFilters(new URLSearchParams('years=1990-1999&length=Short&rating=7&language=cs'))).toEqual({ years: '1990-1999', length: 'Short', rating: 7, language: 'cs' });
        expect(readFilters(new URLSearchParams('years=1-2&length=1&rating=99&language=../x'))).toEqual({});
    });

    it('leaves the side open that has no year', () => {
        expect(toQuery({ years: '2020-' }, 'Movie', 'Popular')).toEqual({ yearFrom: '2020' });
        expect(toQuery({ years: '-1979' }, 'Movie', 'Popular')).toEqual({ yearTo: '1979' });
    });

    it('means something else by a long episode than by a long film', () => {
        expect(toQuery({ length: 'Long' }, 'Movie', 'Popular')).toEqual({ minutesFrom: '120' });
        expect(toQuery({ length: 'Long' }, 'Series', 'Popular')).toEqual({ minutesFrom: '60' });
    });

    it('does not ask for years and ratings that cannot be', () => {
        const filters = { years: '1980-1989', rating: 8, language: 'fr' } as const;
        expect(toQuery(filters, 'Movie', 'New')).toEqual({ rating: '8', originalLanguage: 'fr' });
        expect(toQuery(filters, 'Movie', 'ComingSoon')).toEqual({ originalLanguage: 'fr' });
    });

    it('keeps the choice of everybody apart, and not what was searched for', () => {
        keepChoice('anna', new URLSearchParams('kind=Series&rating=7&search=secret'));
        expect(readChoice('anna')).toBe('kind=Series&rating=7');
        expect(readChoice('ben')).toBe('');
    });
});
