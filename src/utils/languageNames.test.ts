import { afterEach, describe, expect, it, vi } from 'vitest';

import globalize from 'lib/globalize';

import { nameLanguages } from './languageNames';

vi.mock('lib/globalize', () => ({ default: { getCurrentLocale: vi.fn(() => 'cs') } }));

const culture = (TwoLetterISOLanguageName: string, ThreeLetterISOLanguageName: string, DisplayName: string) => ({ TwoLetterISOLanguageName, ThreeLetterISOLanguageName, DisplayName });
const all = [ culture('cs', 'ces', 'Czech'), culture('en', 'eng', 'English'), culture('', 'x!', 'Something'), culture('en', 'enx', 'English again') ];

describe('nameLanguages', () => {
    afterEach(() => vi.mocked(globalize.getCurrentLocale).mockReturnValue('cs'));

    it('names them in the language of the reader, in its order', () => {
        const named = nameLanguages(all);
        expect(named.map(i => i.DisplayName)).toEqual([ 'Angličtina', 'Čeština', 'English again', 'Something' ]);
        expect(named[1].ThreeLetterISOLanguageName).toBe('ces');
    });

    it('leaves English alone', () => {
        vi.mocked(globalize.getCurrentLocale).mockReturnValue('en-us');
        expect(nameLanguages(all)).toBe(all);
    });
});
