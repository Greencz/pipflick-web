import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import { describe, expect, it } from 'vitest';

import { chooseSource, formatTime, getBackdrop, getLinesUrl, getPicture, getTitles, makeState, makeStream, type Report } from './stream';

const ADDRESS = 'http://films.example:8096/base';
const film: BaseItemDto = { Id: 'f1', Name: 'Film', MediaType: 'Video', Type: 'Movie', ProductionYear: 2010 };
const report: Report = {
    PlayMethod: 'DirectPlay', PositionTicks: 0, CanSeek: true, IsPaused: false, IsMuted: false, VolumeLevel: 50, RepeatMode: 'RepeatNone'
};

describe('the stream', () => {
    it('takes the version that needs the least work', () => {
        const converted: MediaSourceInfo = { Id: 'c', SupportsTranscoding: true, TranscodingUrl: '/x' };
        const direct: MediaSourceInfo = { Id: 'd', SupportsDirectPlay: true };
        expect(chooseSource([ converted, direct ])?.Id).toBe('d');
        expect(chooseSource([ converted ])?.Id).toBe('c');
        expect(chooseSource([ { Id: 'n', SupportsTranscoding: true } ])).toBeUndefined();
    });

    it('plays the file as it is when it can', () => {
        const stream = makeStream(film, { Id: 's1', Container: 'mov,mp4,m4a', SupportsDirectPlay: true, ETag: 'e&1' }, ADDRESS, 'k/1');
        const url = new URL(stream.url);
        expect(url.pathname).toBe('/base/Videos/f1/stream.mov');
        expect(Object.fromEntries(url.searchParams)).toEqual({ static: 'true', mediaSourceId: 's1', ApiKey: 'k/1', tag: 'e&1' });
        expect(stream.method).toBe('DirectPlay');
        expect(makeStream({ ...film, MediaType: 'Audio' }, { Container: 'mp3', SupportsDirectPlay: true }, ADDRESS, 'k').contentType).toBe('audio/mpeg');
    });

    it('says how the pieces of a converted one are packed', () => {
        const source: MediaSourceInfo = { TranscodingUrl: '/videos/f1/master.m3u8?a=1', TranscodingContainer: 'mp4' };
        expect(makeStream(film, source, ADDRESS, 'k')).toEqual({
            url: `${ADDRESS}/videos/f1/master.m3u8?a=1`, contentType: 'application/x-mpegURL', method: 'Transcode', pieces: 'mp4'
        });
        expect(makeStream(film, { ...source, TranscodingContainer: 'ts' }, ADDRESS, 'k').pieces).toBe('ts');
    });

    it('asks for the lines of subtitles, unless they are in the picture', () => {
        const track: MediaStream = { DeliveryMethod: 'External', DeliveryUrl: '/Videos/f1/s1/Subtitles/2/0/Stream.vtt?ApiKey=k' };
        expect(getLinesUrl(track, ADDRESS)).toBe(`${ADDRESS}/Videos/f1/s1/Subtitles/2/0/Stream.js?ApiKey=k`);
        expect(getLinesUrl({ ...track, DeliveryMethod: 'Encode' }, ADDRESS)).toBeUndefined();
        expect(getLinesUrl(undefined, ADDRESS)).toBeUndefined();
    });
});

describe('what is shown', () => {
    const episode: BaseItemDto = {
        Id: 'e1', Type: 'Episode', Name: 'Start', SeriesName: 'Series', SeriesId: 's1', SeriesPrimaryImageTag: 't', ParentIndexNumber: 1, IndexNumber: 2,
        ParentBackdropItemId: 's1', ParentBackdropImageTags: [ 'b' ]
    };

    it('names films, episodes and songs', () => {
        expect(getTitles(film)).toEqual([ 'Film', '2010' ]);
        expect(getTitles(episode)).toEqual([ 'Series', 'S1 E2 · Start' ]);
        expect(getTitles({ ...episode, ParentIndexNumber: null, IndexNumber: null })).toEqual([ 'Series', 'Start' ]);
        expect(getTitles({ MediaType: 'Audio', Name: 'Song', Artists: [ 'A', 'B' ] })).toEqual([ 'Song', 'A, B' ]);
    });

    it('takes the pictures of the series when an episode has none', () => {
        expect(getBackdrop(episode, ADDRESS)).toContain('/Items/s1/Images/Backdrop?');
        expect(getPicture(episode, ADDRESS)).toContain('/Items/s1/Images/Primary?');
        expect(getBackdrop(film, ADDRESS)).toBeUndefined();
    });

    it('writes times', () => {
        expect([ 0, 65, 3723, NaN, -3 ].map(formatTime)).toEqual([ '0:00', '1:05', '1:02:03', '0:00', '0:00' ]);
    });

    it('tells phones and computers what they need, and stays small', () => {
        const track: MediaStream = { Index: 1, Type: 'Audio', DisplayTitle: 'English', Path: '/private/path', Profile: 'LC' };
        const state = makeState(episode, { RunTimeTicks: 5, MediaStreams: [ track ] }, report, film);
        expect(state.ItemId).toBe('e1');
        expect(state.NextMediaType).toBe('Video');
        expect(state.NowPlayingItem).toMatchObject({ RunTimeTicks: 5, PrimaryImageItemId: 's1', PrimaryImageTag: 't', BackdropItemId: 's1', BackdropImageTag: 'b' });
        expect(JSON.stringify(state)).not.toContain('private');
    });
});
