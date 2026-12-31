import { afterEach, describe, expect, it, vi } from 'vitest';

import { getFirstSound, isPlayedByApp, offerToApp } from './appVideo';

describe('offerToApp', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('leaves the film to the browser where no app wants it', () => {
        const video = document.createElement('video');
        expect(offerToApp(video)).toBe(false);
        vi.stubGlobal('NativeShell', { attachVideo: () => false });
        expect(offerToApp(video)).toBe(false);
        expect(isPlayedByApp(video)).toBe(false);
    });

    it('remembers which one the app plays', () => {
        vi.stubGlobal('NativeShell', { attachVideo: () => true });
        const video = document.createElement('video');
        expect(offerToApp(video)).toBe(true);
        expect(isPlayedByApp(video)).toBe(true);
        expect(isPlayedByApp(document.createElement('video'))).toBe(false);
        expect(isPlayedByApp(null)).toBe(false);
    });
});

describe('getFirstSound', () => {
    const MediaStreams = [ { Type: 'Video', Index: 0 }, { Type: 'Audio', Index: 1 }, { Type: 'Subtitle', Index: 2 }, { Type: 'Audio', Index: 3 } ];

    it('counts only the languages', () => {
        expect(getFirstSound({ MediaStreams, DefaultAudioStreamIndex: 3 }, 'DirectPlay')).toBe(1);
        expect(getFirstSound({ MediaStreams, DefaultAudioStreamIndex: 1 }, 'DirectStream')).toBe(0);
    });

    it('leaves it to the app when it is not known or was converted', () => {
        expect(getFirstSound({ MediaStreams }, 'DirectPlay')).toBe(-1);
        expect(getFirstSound({ MediaStreams: null, DefaultAudioStreamIndex: 1 }, 'DirectPlay')).toBe(-1);
        expect(getFirstSound({ MediaStreams, DefaultAudioStreamIndex: 3 }, 'Transcode')).toBe(-1);
    });
});
