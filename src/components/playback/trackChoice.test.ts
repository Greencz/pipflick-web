import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { findStream, getChosenTrack, rememberTrack, TRACK_OFF } from './trackChoice';

const store = new Map<string, string>();
vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value)
});

const film = (...streams: object[]) => ({
    Id: 'film',
    MediaStreams: streams.map((stream, Index) => ({ Index, ...stream }))
}) as MediaSourceInfo;

const video = { Type: 'Video' };
const english = { Type: 'Audio', Language: 'eng' };
const czech = { Type: 'Audio', Language: 'cze' };
const subtitle = { Type: 'Subtitle', Language: 'cze', Codec: 'subrip' };
const forced = { ...subtitle, IsForced: true };
const file = { ...subtitle, IsExternal: true, Path: '/films/film.cs.srt' };

describe('trackChoice', () => {
    beforeEach(() => store.clear());

    it('has no opinion until something is picked', () => {
        expect(getChosenTrack(film(video, english), 'Audio')).toBeUndefined();
    });

    it('returns the picked tracks', () => {
        const source = film(video, english, czech, subtitle);
        rememberTrack(source, 'Audio', 2);
        rememberTrack(source, 'Subtitle', 3);
        expect(getChosenTrack(source, 'Audio')).toBe(2);
        expect(getChosenTrack(source, 'Subtitle')).toBe(3);
    });

    it('remembers that subtitles are off', () => {
        const source = film(video, english, subtitle);
        rememberTrack(source, 'Subtitle', TRACK_OFF);
        expect(getChosenTrack(source, 'Subtitle')).toBe(TRACK_OFF);
    });

    it('follows a track when a new subtitle file renumbers everything', () => {
        rememberTrack(film(video, english, czech, forced, subtitle), 'Audio', 2);
        rememberTrack(film(video, english, czech, forced, subtitle), 'Subtitle', 4);
        const renumbered = film(file, video, english, czech, forced, subtitle);
        expect(getChosenTrack(renumbered, 'Audio')).toBe(3);
        expect(getChosenTrack(renumbered, 'Subtitle')).toBe(5);
    });

    it('forgets a track that no longer exists', () => {
        rememberTrack(film(video, english, file), 'Subtitle', 2);
        expect(getChosenTrack(film(video, english, subtitle), 'Subtitle')).toBeUndefined();
    });

    it('ignores a number that belongs to another kind of track', () => {
        const source = film(video, english, subtitle);
        rememberTrack(source, 'Subtitle', 1);
        expect(getChosenTrack(source, 'Subtitle')).toBeUndefined();
    });

    it('finds a stream by number even when the list has gaps', () => {
        const source = { Id: 'film', MediaStreams: [ { Index: 0 }, { Index: 4, Language: 'cze' } ] } as MediaSourceInfo;
        expect(findStream(source, 4)?.Language).toBe('cze');
        expect(findStream(source, 1)).toBeUndefined();
    });
});
