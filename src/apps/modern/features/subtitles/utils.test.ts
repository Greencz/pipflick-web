import { describe, expect, it } from 'vitest';

import type { FoundSubtitle } from './types';
import { formatTiming, getLanguageName, getLanguages } from './utils';

const found = (Language: string): FoundSubtitle => ({ Id: Language, Language, Name: '', Provider: '', Score: 1, IsForced: false, IsHearingImpaired: false });

describe('subtitles', () => {
    it('shows by how much they are moved', () => {
        expect([ 1500, -200, 0, 12000, 300 ].map(formatTiming)).toEqual([ '+1.5 s', '\u22120.2 s', '0 s', '+12 s', '+0.3 s' ]);
    });

    it('puts the languages somebody wants first', () => {
        expect(getLanguages([ found('en'), found('de'), found('cs'), found('en'), found('pt-BR') ], [ 'cs', 'pt' ])).toEqual([ 'cs', 'pt-BR', 'en', 'de' ]);
    });

    it('names languages, also odd ones', () => {
        expect(getLanguageName('cs', 'en')).toBe('Czech');
        expect(getLanguageName('??', 'en')).toBe('??');
    });
});
