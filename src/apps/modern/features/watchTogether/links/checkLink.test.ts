// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { checkLink } from './checkLink';

vi.mock('lib/globalize', () => ({ default: { getCurrentLocale: () => 'en' } }));
vi.mock('./players/loadScript', () => ({ loadScript: () => Promise.resolve() }));

const ID = 'aqz-KE-bpKQ';
const YOUTUBE = `https://youtu.be/${ID}`;
const VIMEO = 'https://vimeo.com/68375962';

/** What the players of the two sites said to us when we asked them, on 29 December 2026. */
const site = { isLive: false, error: 0, seconds: 0, playError: '' };

class FakeYouTube {
    private readonly startedAt = Date.now();
    private isPlaying = false;
    playerInfo = { currentTime: 0 };

    constructor(_frame: unknown, { events }: { events: Record<string, (event: { data: number }) => void> }) {
        setTimeout(() => site.error ? events.onError({ data: site.error }) : events.onReady({ data: 0 }));
    }

    // It says so only after it was asked to play
    getVideoData = () => ({ title: 'A video', isLive: site.isLive && this.isPlaying && Date.now() - this.startedAt > 20 });
    getDuration = () => this.isPlaying ? site.seconds : 0;
    getCurrentTime = () => this.playerInfo.currentTime;
    getPlayerState = () => 1;
    playVideo = () => {
        this.isPlaying = true;
        setTimeout(() => {
            this.playerInfo = { currentTime: site.isLive ? 5693944 : 0.4 };
        }, 40);
    };
    pauseVideo = vi.fn();
    setVolume = vi.fn();
    mute = vi.fn();
    unMute = vi.fn();
    destroy = vi.fn();
}

class FakeVimeo {
    ready = () => Promise.resolve();
    getDuration = () => Promise.resolve(site.seconds);
    getVideoTitle = () => Promise.resolve('');
    setMuted = () => Promise.resolve(true);
    setVolume = () => Promise.resolve(1);
    setPlaybackRate = () => Promise.resolve(1);
    on = vi.fn();
    pause = () => Promise.resolve();
    destroy = () => Promise.resolve();
    play = () => site.playError ? Promise.reject(Object.assign(new Error('no'), { name: site.playError })) : Promise.resolve();
}

const check = (text: string) => checkLink(text, document.createElement('div')).then(link => link.title, (err: { problem: string }) => err.problem);

describe('checkLink', () => {
    beforeEach(() => {
        Object.assign(site, { isLive: false, error: 0, seconds: 0, playError: '' });
        Object.assign(window, { YT: { Player: FakeYouTube, ready: (callback: () => void) => callback() }, Vimeo: { Player: FakeVimeo } });
        vi.stubGlobal('location', { ...window.location, hostname: 'flick.example.com', protocol: 'https:', origin: 'https://flick.example.com' });
    });

    it('accepts an ordinary video', async () => {
        site.seconds = 635;
        expect(await check(YOUTUBE)).toBe('A video');
    });

    it('notices a broadcast that only shows itself while it plays', async () => {
        Object.assign(site, { isLive: true, seconds: 5697544 });
        expect(await check(YOUTUBE)).toBe('Live');
    });

    it('notices it by its length too', async () => {
        site.seconds = 5697544;
        expect(await check(YOUTUBE)).toBe('Live');
    });

    it('says when the address of PipFlick can be the reason', async () => {
        site.error = 150;
        expect(await check(YOUTUBE)).toBe('NoEmbedding');
        // eslint-disable-next-line sonarjs/no-hardcoded-ip -- an example
        vi.stubGlobal('location', { ...window.location, hostname: '192.168.1.5' });
        expect(await check(YOUTUBE)).toBe('NoEmbeddingByNumber');
        site.error = 100;
        expect(await check(YOUTUBE)).toBe('NotFound');
    });

    it('tells a private video of Vimeo from a broadcast', async () => {
        site.playError = 'PrivacyError';
        expect(await check(VIMEO)).toBe('Private');
        site.playError = 'PasswordError';
        expect(await check(VIMEO)).toBe('Private');
        site.playError = '';
        expect(await check(VIMEO)).toBe('Live');
    });
});
