import globalize from 'lib/globalize';

import { getLanguageName } from '../subtitles/languages';

import type { DiscoverList, MediaKind } from './types';

/** From the first to the last year. Without one of them it is open to that side. */
export const YEARS = [ '2020-', '2010-2019', '2000-2009', '1990-1999', '1980-1989', '-1979' ] as const;
export const LENGTHS = [ 'Short', 'Medium', 'Long' ] as const;
export const RATINGS = [ 6, 7, 8 ] as const;

export type Years = typeof YEARS[number];
export type Length = typeof LENGTHS[number];

export interface DiscoverFilters {
    years?: Years
    length?: Length
    rating?: number
    /** The language it was made in. */
    language?: string
}

export type FilterName = keyof DiscoverFilters;

export const FILTERS: FilterName[] = [ 'years', 'length', 'rating', 'language' ];

/** The languages most films are made in, as the film database names them. */
export const FILM_LANGUAGES = [
    'ar', 'bg', 'bn', 'ca', 'cn', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'eu', 'fa', 'fi', 'fr', 'ga', 'he', 'hi', 'hr', 'hu', 'id', 'is', 'it', 'ja', 'ka', 'kk',
    'ko', 'lt', 'lv', 'mk', 'ml', 'mr', 'ms', 'nl', 'no', 'pa', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sq', 'sr', 'sv', 'ta', 'te', 'th', 'tl', 'tr', 'uk', 'ur', 'vi', 'zh'
];

/** In minutes. */
const MINUTES: Record<Length, { from?: number, to?: number }> = { Short: { to: 90 }, Medium: { from: 90, to: 120 }, Long: { from: 120 } };

/** The film database writes Cantonese in its own way. */
export const getFilmLanguageName = (language: string) => {
    const locale = globalize.getCurrentLocale() || 'en';
    const name = getLanguageName(language === 'cn' ? 'yue' : language, locale);
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
};

/**
 * What is new or not out yet has its year already, and nobody has rated what is not out. How long the episodes of a
 * series are is mostly missing or wrong in the film database.
 */
export const isFilterFor = (name: FilterName, kind: MediaKind, list: DiscoverList) => {
    if (name === 'length') return kind === 'Movie';
    if (name === 'years') return list === 'Popular';
    return name !== 'rating' || list !== 'ComingSoon';
};

/** Only what makes sense, because anybody can write anything into an address. */
export const readFilters = (params: URLSearchParams): DiscoverFilters => ({
    years: YEARS.find(i => i === params.get('years')),
    length: LENGTHS.find(i => i === params.get('length')),
    rating: RATINGS.find(i => String(i) === params.get('rating')),
    language: FILM_LANGUAGES.find(i => i === params.get('language'))
});

/** What the server is asked for. */
export const toQuery = (filters: DiscoverFilters, kind: MediaKind, list: DiscoverList) => {
    const query: Record<string, string> = {};
    const add = (name: string, value?: string | number) => {
        if (value) query[name] = String(value);
    };
    if (filters.years && isFilterFor('years', kind, list)) {
        const [ from, to ] = filters.years.split('-');
        add('yearFrom', from);
        add('yearTo', to);
    }
    if (filters.length && isFilterFor('length', kind, list)) {
        const { from, to } = MINUTES[filters.length];
        add('minutesFrom', from);
        add('minutesTo', to);
    }
    if (isFilterFor('rating', kind, list)) add('rating', filters.rating);
    add('originalLanguage', filters.language);
    return query;
};

const getYearsText = (years: string) => {
    const [ from, to ] = years.split('-');
    if (!to) return globalize.translate('DiscoverYearsSince', from);
    return from ? `${from}–${to}` : globalize.translate('DiscoverYearsUntil', to);
};

/** A few words for one of the choices, like "At least 7". */
export const getFilterText = (name: FilterName, value: string) => {
    switch (name) {
        case 'years': return getYearsText(value);
        case 'length': return globalize.translate(`DiscoverFilm${value}`);
        case 'rating': return globalize.translate('DiscoverRatingFrom', value);
        default: return getFilmLanguageName(value);
    }
};

const getKey = (userId: string) => `discover-${userId}`;

/** For the next time. What somebody searched for is not kept. */
export const keepChoice = (userId: string, params: URLSearchParams) => {
    const kept = new URLSearchParams(params);
    kept.delete('search');
    localStorage.setItem(getKey(userId), kept.toString());
};

export const readChoice = (userId: string) => localStorage.getItem(getKey(userId)) ?? '';
