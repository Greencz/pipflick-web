/* eslint-disable sonarjs/no-clear-text-protocols -- what people paste */
import { describe, expect, it } from 'vitest';

import { getFileTitle, getUsableAddress, isBlockedByHttps, looksLikeAddress, readAddress, readStart } from './address';

const ID = 'aqz-KE-bpKQ';

describe('readAddress', () => {
    it.each([
        [ `https://www.youtube.com/watch?v=${ID}`, 0 ],
        [ `https://m.youtube.com/watch?list=PL1&v=${ID}&t=90`, 90000 ],
        [ `https://music.youtube.com/watch?v=${ID}`, 0 ],
        [ `https://youtu.be/${ID}?si=abc&t=1m30s`, 90000 ],
        [ `youtu.be/${ID}`, 0 ],
        [ `https://www.youtube.com/shorts/${ID}`, 0 ],
        [ `https://www.youtube.com/live/${ID}?feature=share`, 0 ],
        [ `https://www.youtube-nocookie.com/embed/${ID}?start=12`, 12000 ],
        [ `https://www.youtube.com/watch?v=${ID}#t=1h2m3s`, 3723000 ]
    ])('finds the video of YouTube in %s', (text, startMs) => {
        expect(readAddress(text).address).toMatchObject({ kind: 'YouTube', videoId: ID, startMs });
    });

    it.each([
        [ 'https://vimeo.com/76979871', undefined ],
        [ 'https://vimeo.com/channels/staffpicks/76979871', undefined ],
        [ 'https://player.vimeo.com/video/76979871?h=8272103f6e', '8272103f6e' ],
        [ 'https://vimeo.com/76979871/8272103f6e', '8272103f6e' ]
    ])('finds the video of Vimeo in %s', (text, hash) => {
        expect(readAddress(text).address).toMatchObject({ kind: 'Vimeo', videoId: '76979871', hash });
    });

    it('tells a stream from a file', () => {
        expect(readAddress(' https://example.com/a/clip.mp4?token=1 ').address).toMatchObject({ kind: 'File', url: 'https://example.com/a/clip.mp4?token=1' });
        expect(readAddress('https://example.com/live/index.m3u8?x=.mp4').address?.kind).toBe('Stream');
    });

    it.each([
        [ 'hello', 'NotAnAddress' ],
        [ '', 'NotAnAddress' ],
        // eslint-disable-next-line sonarjs/code-eval -- it has to be refused
        [ 'javascript:alert(1)', 'NotAnAddress' ],
        [ 'file:///etc/passwd', 'NotAnAddress' ],
        [ 'https://me:secret@example.com/a.mp4', 'HasPassword' ],
        [ `https://example.com/${'a'.repeat(2000)}`, 'TooLong' ],
        [ 'https://www.youtube.com/@somebody', 'NotOneVideo' ],
        [ 'https://www.youtube.com/playlist?list=PL1', 'NotOneVideo' ],
        [ 'https://vimeo.com/channels/staffpicks', 'NotOneVideo' ],
        [ 'https://www.netflix.com/watch/80100172', 'ClosedSite' ],
        [ 'https://www.disneyplus.com/play/1', 'ClosedSite' ],
        [ 'https://www.amazon.co.uk/gp/video/detail/1', 'ClosedSite' ],
        [ 'https://www.twitch.tv/somebody', 'Live' ]
    ])('says what is wrong with %s', (text, problem) => {
        expect(readAddress(text).problem).toBe(problem);
    });

    it('is not fooled by a similar name', () => {
        expect(readAddress('https://notnetflix.com/a.mp4').address?.kind).toBe('File');
        expect(readAddress(`https://youtube.com.example.org/watch?v=${ID}`).address?.kind).toBe('File');
    });
});

describe('looksLikeAddress', () => {
    it('tells an address from the name of a film', () => {
        expect([ 'https://a.cz/b', 'www.youtube.com/watch?v=1', 'youtu.be/abc' ].map(looksLikeAddress)).toEqual([ true, true, true ]);
        expect([ 'Charade', 'Mr. Robot', 'His Girl Friday', '9 1/2 weeks', '' ].map(looksLikeAddress)).toEqual([ false, false, false, false, false ]);
    });
});

describe('the small helpers', () => {
    it('reads times', () => {
        expect([ '90', '90s', '1m30s', '1h', 'abc', '', null ].map(readStart)).toEqual([ 90000, 90000, 90000, 3600000, 0, 0, 0 ]);
    });

    it('tries https where http can not work', () => {
        const { address } = readAddress('http://a.cz/b.mp4');
        expect(getUsableAddress(address!, 'https:')).toMatchObject({ address: { url: 'https://a.cz/b.mp4' }, isUpgraded: true });
        expect(getUsableAddress(address!, 'http:')).toMatchObject({ address: { url: 'http://a.cz/b.mp4' }, isUpgraded: false });
    });

    it('knows that http does not work on an https page', () => {
        expect(isBlockedByHttps('http://a.cz/b.mp4', 'https:')).toBe(true);
        expect(isBlockedByHttps('http://a.cz/b.mp4', 'http:')).toBe(false);
        expect(isBlockedByHttps('https://a.cz/b.mp4', 'https:')).toBe(false);
    });

    it('makes a title from the address', () => {
        expect(getFileTitle('https://a.cz/x/Big_Buck%20Bunny.1080p.mp4?t=1')).toBe('Big Buck Bunny 1080p');
        expect(getFileTitle('https://a.cz/')).toBe('a.cz');
        expect(getFileTitle('https://a.cz/%E0%A4%A.mp4')).toBe('%E0%A4%A');
    });
});
/* eslint-enable sonarjs/no-clear-text-protocols */
