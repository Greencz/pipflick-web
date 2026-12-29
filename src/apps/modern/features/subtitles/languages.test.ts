import { describe, expect, it } from 'vitest';

import { filterLanguages, foldText, getLanguageName, getLanguageOptions, sortLanguages, sortResults, toTag } from './languages';
import type { FoundSubtitle } from './types';

const LANGUAGES = [
    { Tag: 'ar', Name: 'Arabic' },
    { Tag: 'cs', Name: 'Czech' },
    { Tag: 'en', Name: 'English' },
    { Tag: 'zh', Name: 'Chinese Simplified' },
    { Tag: 'zh-TW', Name: 'Chinese Traditional' },
    { Tag: 'pl', Name: 'Polish' },
    { Tag: 'pt', Name: 'Portuguese' },
    { Tag: 'pt-BR', Name: 'Portuguese (Brazil)' },
    { Tag: 'es-419', Name: 'Spanish (Latino)' },
    { Tag: 'es', Name: 'Spanish' }
];

const find = (text: string, locale = 'en') => filterLanguages(getLanguageOptions(LANGUAGES, locale), text).map(i => i.tag);

describe('languages', () => {
    it('knows a language whichever way it is written', () => {
        expect([ 'cze', 'ces', 'cs-CZ', 'CS', 'en-us', 'pt-BR', 'pob', 'pt-PT', 'zh-Hant', 'zh_TW', 'zh-CN', 'es-MX', 'es-ES' ].map(toTag))
            .toEqual([ 'cs', 'cs', 'cs', 'cs', 'en', 'pt-BR', 'pt-BR', 'pt', 'zh-TW', 'zh-TW', 'zh', 'es-419', 'es' ]);
        expect([ '', undefined, null, 'und', '??' ].map(toTag)).toEqual([ undefined, undefined, undefined, undefined, undefined ]);
    });

    it('names them for the reader and in the language itself', () => {
        const names = Object.fromEntries(getLanguageOptions(LANGUAGES, 'cs').map(i => [ i.tag, `${i.name}, ${i.ownName}` ]));
        expect(names.es).toBe('Španělština, español');
        expect(names.ar).toBe('Arabština, العربية');
        expect(names.cs).toBe('Čeština, undefined');
        expect(getLanguageOptions(LANGUAGES, 'en').find(i => i.tag === 'zh-TW')?.name).toBe('Traditional Chinese');
    });

    it('finds them without accents, in the language of the reader, their own and English', () => {
        expect(find('spanel', 'cs')).toEqual([ 'es', 'es-419' ]);
        expect(find('ESPAN', 'cs')).toEqual([ 'es', 'es-419' ]);
        expect(find('span')).toEqual([ 'es', 'es-419' ]);
        expect(find('espanol')).toEqual([ 'es', 'es-419' ]);
        expect(find('czech', 'cs')).toEqual([ 'cs' ]);
        expect(find('عرب')).toEqual([ 'ar' ]);
        expect(find('brasil')).toEqual([ 'pt-BR' ]);
        expect(find('polish')).toEqual([ 'pl' ]);
        expect(find('klingon')).toEqual([]);
        expect(find('  ')).toHaveLength(LANGUAGES.length);
        expect(foldText('Łódź Ø ß')).toBe('lodz o ss');
    });

    it('takes the name of the server when the browser does not know one', () => {
        expect(getLanguageName('x-new', 'cs')).toBe('x-new');
        expect(getLanguageOptions([ { Tag: 'x-new', Name: 'Newish', LocalName: 'novština' } ], 'cs')[0].name).toBe('Novština');
        expect(getLanguageName('x-new', 'cs')).toBe('novština');
    });

    it('puts those somebody wants first, each once', () => {
        const options = getLanguageOptions(LANGUAGES, 'en');
        const tags = sortLanguages(options, [ 'spa', '', null, 'cze', 'cs', 'xx', 'en-us' ]).map(i => i.tag);
        expect(tags.slice(0, 6)).toEqual([ 'es', 'cs', 'en', 'pt', 'pt-BR', 'pl' ]);
        expect(tags[tags.length - 1]).toBe('zh-TW');
        expect(tags).toHaveLength(LANGUAGES.length);
    });

    it('prefers people to machines, then whole subtitles, then a good match', () => {
        const found = (Id: string, Score: number, more: Partial<FoundSubtitle> = {}): FoundSubtitle => ({ Id, Score, Language: 'es', Name: '', Provider: '', IsForced: false, IsHearingImpaired: false, IsMachineTranslated: false, ...more });
        expect(sortResults([
            found('machine', 99, { IsMachineTranslated: true }), found('forced', 98, { IsForced: true }), found('sounds', 97, { IsHearingImpaired: true }), found('low', 40), found('high', 80)
        ]).map(i => i.Id)).toEqual([ 'high', 'low', 'sounds', 'forced', 'machine' ]);
    });
});
