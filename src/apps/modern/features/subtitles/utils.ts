import type { FoundSubtitle } from './types';

/** "+1.5 s", "−0.2 s" or "0 s". */
export const formatTiming = (milliseconds: number) => {
    const seconds = Math.abs(milliseconds) / 1000;
    let sign = '';
    if (milliseconds > 0) sign = '+';
    else if (milliseconds < 0) sign = '\u2212';
    return `${sign}${seconds.toFixed(seconds % 1 ? 1 : 0)} s`;
};

/** The languages that were found, those somebody wants first. */
export const getLanguages = (results: FoundSubtitle[], preferred: string[]) => {
    const rank = (language: string) => {
        const index = preferred.findIndex(i => language.toLowerCase().startsWith(i.toLowerCase()));
        return index < 0 ? preferred.length : index;
    };
    return [ ...new Set(results.map(i => i.Language)) ].sort((a, b) => rank(a) - rank(b));
};

export const getLanguageName = (language: string, locale: string) => {
    try {
        return new Intl.DisplayNames([ locale ], { type: 'language' }).of(language) || language;
    } catch {
        return language;
    }
};
