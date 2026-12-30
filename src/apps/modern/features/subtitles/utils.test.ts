import { describe, expect, it } from 'vitest';

import { getLanguageName } from './languages';
import type { FoundSubtitle } from './types';
import { describeTrack, formatTiming, getLanguages, getSubtitleKind, getTrackLanguages, groupTracks, nameVersions, pickTrack, splitTracks } from './utils';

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

    it('puts the tracks of one language together', () => {
        const groups = groupTracks([ { Index: 1, Language: 'eng' }, { Index: 2, Language: 'cze' }, { Index: 3, Language: 'en' }, { Index: 4 }, { Index: 5, Language: 'pob' }, { Index: 6, Language: 'por' }, { Index: 7, Language: 'und' } ]);
        expect([ ...groups ].map(([ tag, tracks ]) => [ tag, tracks.map(i => i.Index) ])).toEqual([ [ 'en', [ 1, 3 ] ], [ 'cs', [ 2 ] ], [ 'none', [ 4, 7 ] ], [ 'pt-BR', [ 5 ] ], [ 'pt', [ 6 ] ] ]);
    });

    it('picks the track most people want', () => {
        const fits = (states: Record<number, 'Fits' | 'DoesNotFit' | 'NotSure'>) => new Map(Object.entries(states).map(([ i, State ]) => [ Number(i), { Index: Number(i), State, Milliseconds: 0, Parts: 0 } ]));
        const tracks = [ { Index: 1, IsForced: true }, { Index: 2, IsHearingImpaired: true }, { Index: 3 }, { Index: 4 } ];
        expect(pickTrack(tracks, fits({}))?.Index).toBe(3);
        expect(pickTrack(tracks, fits({ 3: 'NotSure', 4: 'Fits' }))?.Index).toBe(4);
        expect(pickTrack(tracks, fits({ 1: 'Fits', 2: 'Fits', 3: 'DoesNotFit', 4: 'DoesNotFit' }))?.Index).toBe(2);
        expect(pickTrack(tracks.slice(0, 1), fits({}))?.Index).toBe(1);
        expect(pickTrack([ { Index: 1, Title: 'Signs' }, { Index: 2, Title: 'SDH', IsHearingImpaired: true }, { Index: 3 } ], fits({}))?.Index).toBe(3);
        expect(pickTrack([], fits({}))).toBeUndefined();
    });

    it('tells the versions of a language apart', () => {
        const name = (...tracks: object[]) => nameVersions(tracks, 'en', key => ({ SubtitlesHearingImpaired: 'also describe sounds', SubtitlesForced: 'foreign parts only' })[key] ?? key);
        expect(name({ Language: 'spa' }, { Language: 'spa', Title: 'SDH', IsHearingImpaired: true }, { Language: 'spa' }, { Language: 'spa', Title: 'Latin America' }, { Language: 'spa', IsForced: true }))
            .toEqual([ 'Normal', 'Also describe sounds', 'Normal 2', 'Latin America', 'Foreign parts only' ]);
        expect(name({ Title: 'commentary' }, {})).toEqual([ 'Commentary', 'SubtitlesNoName' ]);
    });

    it('knows which of them can take another look', () => {
        expect([ 'subrip', 'ASS', 'ssa', 'PGSSUB', 'dvdsub', undefined ].map(Codec => getSubtitleKind({ Codec }))).toEqual([ 'text', 'styled', 'styled', 'picture', 'picture', 'text' ]);
        expect(getSubtitleKind({ Codec: 'subrip', DeliveryMethod: 'Encode' })).toBe('picture');
        expect(getSubtitleKind()).toBeUndefined();
    });
});
