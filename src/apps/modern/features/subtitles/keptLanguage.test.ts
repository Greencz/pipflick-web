import { describe, expect, it, vi } from 'vitest';

vi.mock('components/toast/toast', () => ({ default: vi.fn() }));
vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));
vi.mock('hooks/api/useUser', () => ({}));

import { findLanguageCode, withLanguage } from './keptLanguage';

const CULTURES = [
    { TwoLetterISOLanguageName: 'cs', ThreeLetterISOLanguageName: 'ces' },
    { TwoLetterISOLanguageName: 'pt', ThreeLetterISOLanguageName: 'por' },
    { TwoLetterISOLanguageName: 'pt-br', ThreeLetterISOLanguageName: 'pt-br' },
    { TwoLetterISOLanguageName: '', ThreeLetterISOLanguageName: 'fil' }
];

describe('the language for every film', () => {
    it('is written the way the settings write it', () => {
        expect([ 'cs', 'pt', 'pt-BR', 'fil', 'xx' ].map(i => findLanguageCode(CULTURES, i))).toEqual([ 'ces', 'por', 'pt-br', 'fil', undefined ]);
    });

    it('turns them on for every film, and off again', () => {
        const old = { SubtitleMode: 'Default' as const, AudioLanguagePreference: 'eng' };
        const on = withLanguage(old, 'ces');
        expect(on).toEqual({ AudioLanguagePreference: 'eng', SubtitleLanguagePreference: 'ces', SubtitleMode: 'Always' });
        expect(withLanguage(on, null)).toEqual({ ...on, SubtitleMode: 'OnlyForced' });
        expect(withLanguage({ SubtitleMode: 'None' }, null)).toEqual({ SubtitleMode: 'None' });
    });
});
