import { describe, expect, it } from 'vitest';

import { getLanguageName } from './languages';
import type { FoundSubtitle } from './types';
import { describeTrack, formatTiming, getLanguages, getSubtitleKind, getTrackLanguages, splitTracks } from './utils';

const found = (Language: string): FoundSubtitle => ({ Id: Language, Language, Name: '', Provider: '', Score: 1, IsForced: false, IsHearingImpaired: false, IsMachineTranslated: false });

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

    it('names tracks without technical words', () => {
        const name = (track: object) => describeTrack(track, 'en', key => key);
        expect(name({ Language: 'eng', LocalizedLanguage: 'English', DisplayTitle: 'English - SUBRIP - External' })).toEqual({ name: 'English', details: [] });
        expect(name({ Language: 'cs', Title: 'Signs', IsForced: true })).toEqual({ name: 'Czech', details: [ 'Signs', 'SubtitlesForced' ] });
        expect(name({ Language: 'und', Title: 'commentary' })).toEqual({ name: 'Commentary', details: [] });
        expect(name({ IsHearingImpaired: true })).toEqual({ name: 'SubtitlesNoName', details: [ 'SubtitlesHearingImpaired' ] });
    });

    it('knows which languages are there, without those for foreign parts only', () => {
        expect(getTrackLanguages([ { Language: 'cze' }, { Language: 'cs' }, { Language: 'eng', IsForced: true }, { Language: 'pt-BR' }, { Language: 'und' }, {} ])).toEqual([ 'cs', 'pt-BR' ]);
    });

    it('separates subtitles of other films, but not the one that is on', () => {
        const fits = new Map([ 1, 2, 3 ].map(Index => [ Index, { Index, State: Index === 1 ? 'Fits' as const : 'DoesNotFit' as const, Milliseconds: 0, Parts: 0 } ]));
        const { good, wrong } = splitTracks([ { Index: 1 }, { Index: 2 }, { Index: 3 }, { Index: 4 } ], fits, 3);
        expect([ good, wrong ].map(i => i.map(j => j.Index))).toEqual([ [ 1, 3, 4 ], [ 2 ] ]);
    });

    it('knows which of them can take another look', () => {
        expect([ 'subrip', 'ASS', 'ssa', 'PGSSUB', 'dvdsub', undefined ].map(Codec => getSubtitleKind({ Codec }))).toEqual([ 'text', 'styled', 'styled', 'picture', 'picture', 'text' ]);
        expect(getSubtitleKind({ Codec: 'subrip', DeliveryMethod: 'Encode' })).toBe('picture');
        expect(getSubtitleKind()).toBeUndefined();
    });
});
