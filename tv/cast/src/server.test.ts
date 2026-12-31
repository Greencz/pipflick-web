/* eslint-disable compat/compat -- a test runs in Node */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeServer } from './server';

const access = { address: 'http://films.example', token: 'k1', userId: 'u1', device: 'Obývák' };
let answers: Record<string, { status?: number, body?: unknown }>;
let asked: { url: URL, init: RequestInit }[];

beforeEach(() => {
    answers = {};
    asked = [];
    vi.stubGlobal('fetch', vi.fn(async (address: string, init: RequestInit = {}) => {
        const url = new URL(address);
        asked.push({ url, init });
        const answer = answers[url.pathname.slice(1)];
        if (!answer) throw new TypeError('Failed to fetch');
        return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200 });
    }));
});
afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the server of the sender', () => {
    it('gets a name it knows, and the key only in the header', async () => {
        answers['Items/a'] = { body: { Id: 'a' } };
        expect(await makeServer(access).getItem('a')).toEqual({ Id: 'a' });
        const { Authorization } = asked[0].init.headers as Record<string, string>;
        expect(Authorization).toContain('Client="Chromecast", Device="Ob%C3%BDv%C3%A1k"');
        expect(Authorization).toContain('Token="k1"');
        expect(asked[0].url.search).toBe('?userId=u1');
    });

    it('says why it did not work', async () => {
        const server = makeServer(access);
        await expect(server.getItem('a')).rejects.toMatchObject({ code: 'unreachable' });
        answers['Items/a'] = { status: 401 };
        await expect(server.getItem('a')).rejects.toMatchObject({ code: 'refused' });
        answers['Items/a'] = { status: 500 };
        await expect(server.getItem('a')).rejects.toMatchObject({ code: 'server 500' });
    });

    it('stays quiet when only a report did not arrive', async () => {
        await expect(makeServer(access).stopConverting('p1')).resolves.toBeUndefined();
    });

    it('goes on with the next episodes, unless the account does not want it', async () => {
        const [ one, two ] = [ 'e1', 'e2' ].map(Id => ({ Id, Type: 'Episode' as const, SeriesId: 's1' }));
        answers['Items/e1'] = { body: one };
        answers['Shows/s1/Episodes'] = { body: { Items: [ one, two ] } };
        answers['Users/Me'] = { body: { Configuration: { EnableNextEpisodeAutoPlay: true } } };
        const server = makeServer(access);
        expect(await server.open([ one ], true)).toEqual([ one, two ]);
        expect(await server.open([ one ], false)).toEqual([ one ]);
        answers['Users/Me'] = { body: { Configuration: { EnableNextEpisodeAutoPlay: false } } };
        expect(await server.open([ one ], true)).toEqual([ one ]);
    });

    it('asks for picture and sound made anew only when it has to', async () => {
        answers['Items/a/PlaybackInfo'] = {};
        const server = makeServer(access);
        await server.getPlaybackInfo('a', {}, 5, {});
        await server.getPlaybackInfo('a', {}, 5, { isConverted: true, audioStreamIndex: 0 });
        const [ usual, converted ] = asked.map(i => JSON.parse(i.init.body as string));
        expect(usual).not.toHaveProperty('EnableDirectPlay');
        expect(converted).toMatchObject({ EnableDirectPlay: false, AllowVideoStreamCopy: false, AudioStreamIndex: 0 });
    });

    it('measures a number the server still understands, and only once in a while', async () => {
        answers['Playback/BitrateTest'] = {};
        const server = makeServer({ ...access, address: 'http://fast.example' });
        const bitrate = await server.measure();
        expect(bitrate).toBeGreaterThan(0);
        expect(bitrate).toBeLessThanOrEqual(120e6);
        const count = asked.length;
        expect(await server.measure()).toBe(bitrate);
        expect(asked).toHaveLength(count);
    });

    it('is careful when nothing can be measured', async () => {
        expect(await makeServer({ ...access, address: 'http://slow.example' }).measure()).toBe(3e6);
    });

    it('takes the lines even from a Jellyfin that knows nothing of moved tracks', async () => {
        const TrackEvents = [ { Text: 'a', StartPositionTicks: 0, EndPositionTicks: 1 } ];
        answers['lines.js'] = { body: { TrackEvents } };
        const server = makeServer(access);
        expect(await server.getLines('http://films.example/lines.js', 'm1', 2)).toEqual({ lines: TrackEvents, later: 0 });
        answers['Videos/m1/Subtitles/Timings'] = { body: [ { Index: 2, Milliseconds: 700 } ] };
        expect((await server.getLines('http://films.example/lines.js', 'm1', 2)).later).toBe(700);
    });
});
/* eslint-enable compat/compat */
