import type { FoundSubtitle } from './types';

/** What the server says about a language: its tag and its English name. Browsers only know the most common ones, so also what the reader calls it. */
export interface SubtitleLanguage {
    Tag: string
    Name: string
    LocalName?: string | null
}

export interface LanguageOption {
    tag: string
    /** In the language of the reader. */
    name: string
    /** In the language itself, when that is something else. */
    ownName?: string
    /** What it can be found by, without accents: the two names and the English one. */
    searchText: [ name: string, ownName: string, englishName: string ]
    /** Stands above the alphabet, because many people look for it. */
    isLikely?: boolean
}

/** Most subtitles are wanted in these. */
const COMMON = [ 'en', 'es', 'fr', 'de', 'it', 'pt', 'pt-BR', 'pl', 'ru', 'ar', 'zh', 'hi', 'ja', 'ko', 'tr', 'nl' ];

/** What the server calls those the browser does not know. */
const serverNames = new Map<string, string>();

/** The regions that have subtitles of their own. */
const REGIONS: Record<string, string> = {
    'pt-br': 'pt-BR',
    pob: 'pt-BR',
    'es-419': 'es-419',
    'es-mx': 'es-419',
    spl: 'es-419',
    'zh-tw': 'zh-TW',
    'zh-hk': 'zh-TW',
    'zh-mo': 'zh-TW',
    'zh-hant': 'zh-TW',
    'zh-hant-tw': 'zh-TW',
    'zh-hant-hk': 'zh-TW',
    zht: 'zh-TW'
};

/** People know them by the way they are written, not by a country. */
const DISPLAY_TAGS: Record<string, string> = { zh: 'zh-Hans', 'zh-TW': 'zh-Hant' };

/** All the marks that belong to a letter, in any script. */
const ACCENTS = (() => {
    try {
        return new RegExp('\\p{M}', 'gu');
    } catch {
        // Old televisions only know the accents of the Latin script
        return /[\u0300-\u036f]/g;
    }
})();

/** Letters that are not made of a letter and an accent. */
const PLAIN_LETTERS: Record<string, string> = { ł: 'l', ø: 'o', đ: 'd', ð: 'd', ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th' };

/** The tag the server uses for a language, whichever way it is written: "cze", "cs-CZ" and "cs" are the same. */
export const toTag = (language: string | null | undefined) => {
    const code = language?.trim().replace(/_/g, '-').toLowerCase();
    if (!code || code === 'und') return undefined;
    if (REGIONS[code]) return REGIONS[code];
    try {
        return new Intl.Locale(code).language;
    } catch {
        return undefined;
    }
};

const getName = (tag: string, locale: string) => {
    try {
        return new Intl.DisplayNames([ locale ], { type: 'language', fallback: 'none' }).of(DISPLAY_TAGS[tag] ?? tag);
    } catch {
        return undefined;
    }
};

const capitalize = (text: string, locale: string) => {
    try {
        return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
    } catch {
        return text;
    }
};

export const getLanguageName = (language: string, locale: string) => getName(language, locale) || serverNames.get(language) || language;

const getOwnName = (tag: string) => {
    try {
        // Otherwise it would answer in the language of the browser
        return Intl.DisplayNames.supportedLocalesOf([ tag ]).length ? getName(tag, tag) : undefined;
    } catch {
        return undefined;
    }
};

/** Without accents and capitals, so that "cestina" finds "Čeština". */
export const foldText = (text: string) => (
    text.normalize('NFKD').replace(ACCENTS, '').toLowerCase().replace(/[łøđðıßæœþ]/g, i => PLAIN_LETTERS[i]).trim()
);

/** Names the languages for the reader, in the order of the alphabet. */
export const getLanguageOptions = (languages: SubtitleLanguage[], locale: string): LanguageOption[] => {
    const known = new Set<string>();
    return languages.map(({ Tag, Name, LocalName }) => {
        serverNames.set(Tag, LocalName || Name);
        let name = capitalize(getName(Tag, locale) || LocalName || Name, locale);
        // Two entries with one name could not be told apart
        if (known.has(name)) name = `${name} (${Name})`;
        known.add(name);
        const ownName = getOwnName(Tag);
        return {
            tag: Tag,
            name,
            ownName: ownName && foldText(ownName) !== foldText(name) ? ownName : undefined,
            searchText: [ foldText(name), foldText(ownName ?? ''), foldText(Name) ] as LanguageOption['searchText']
        };
    }).sort((a, b) => a.name.localeCompare(b.name, locale));
};

/** Puts the languages somebody probably wants first, each once, then the ones many people look for. */
export const sortLanguages = (options: LanguageOption[], preferred: (string | null | undefined)[]) => {
    const tags = [ ...new Set([ ...preferred.map(toTag), ...COMMON ]) ];
    const first = tags.map(tag => options.find(i => i.tag === tag)).filter((i): i is LanguageOption => !!i);
    return [ ...first.map(i => ({ ...i, isLikely: true })), ...options.filter(i => !first.includes(i)) ];
};

/** Those that begin with the text come before those that only contain it, and Spanish before Latin American Spanish. */
export const filterLanguages = (options: LanguageOption[], text: string) => {
    const wanted = foldText(text);
    if (!wanted) return options;
    const rank = ({ tag, searchText: [ name, ownName, englishName ] }: LanguageOption) => {
        if (tag.toLowerCase() === wanted) return 0;
        if (name.startsWith(wanted) || ownName.startsWith(wanted)) return tag.includes('-') ? 2 : 1;
        const all = `${name} ${ownName} ${englishName}`;
        if (all.split(/[\s(-]+/).some(word => word.startsWith(wanted))) return 3;
        return all.includes(wanted) ? 4 : undefined;
    };
    return options
        .map(option => ({ option, order: rank(option) }))
        .filter((i): i is { option: LanguageOption, order: number } => i.order !== undefined)
        .sort((x, y) => x.order - y.order)
        .map(i => i.option);
};

/** The best first: written by people, for the whole film, without descriptions of sounds, and made for this file. */
export const sortResults = (results: FoundSubtitle[]) => [ ...results ].sort((a, b) => (
    Number(a.IsMachineTranslated) - Number(b.IsMachineTranslated)
    || Number(a.IsForced) - Number(b.IsForced)
    || Number(a.IsHearingImpaired) - Number(b.IsHearingImpaired)
    || b.Score - a.Score
));
