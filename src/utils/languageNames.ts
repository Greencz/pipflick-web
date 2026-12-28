import type { CultureDto } from '@jellyfin/sdk/lib/generated-client/models/culture-dto';

import globalize from 'lib/globalize';

/** The server only knows the English names of languages. The browser knows them in the language of the reader. */
export const nameLanguages = <T extends CultureDto>(cultures: T[]): T[] => {
    const locale = globalize.getCurrentLocale();
    // The English names stay where the browser cannot name them
    if (!locale || /^en\b/i.test(locale) || !Intl.DisplayNames) return cultures;

    try {
        const names = new Intl.DisplayNames([ locale ], { type: 'language', fallback: 'none' });
        const known = new Set<string>();
        const getName = ({ TwoLetterISOLanguageName: short, ThreeLetterISOLanguageName: long }: T) => {
            try {
                return names.of(short || long || '');
            } catch {
                return undefined;
            }
        };
        return cultures.map(culture => {
            const name = getName(culture);
            // Two entries with one name could not be told apart
            if (!name || known.has(name)) return culture;
            known.add(name);
            return { ...culture, DisplayName: name.charAt(0).toLocaleUpperCase(locale) + name.slice(1) };
        }).sort((a, b) => (a.DisplayName ?? '').localeCompare(b.DisplayName ?? '', locale));
    } catch (err) {
        console.warn('[languageNames] could not translate the names of languages', err);
        return cultures;
    }
};
