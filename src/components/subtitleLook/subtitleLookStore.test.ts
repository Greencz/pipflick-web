import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ records: {} as Record<string, string | null>, isDown: false }));

vi.mock('lib/jellyfin-apiclient', () => ({
    ServerConnections: { getApi: () => ({}), currentApiClient: () => undefined }
}));
vi.mock('@jellyfin/sdk/lib/utils/api/display-preference-api', () => ({
    getDisplayPreferenceApi: () => ({
        getDisplayPreferences: ({ userId }: { userId: string }) => (
            server.isDown ? Promise.reject(new Error('down')) : Promise.resolve({ data: { CustomPrefs: { look: server.records[userId] } } })
        ),
        updateDisplayPreferences: ({ userId, displayPreferencesDto }: { userId: string, displayPreferencesDto: { CustomPrefs: { look: string } } }) => {
            if (server.isDown) return Promise.reject(new Error('down'));
            server.records[userId] = displayPreferencesDto.CustomPrefs.look;
            return Promise.resolve();
        }
    })
}));

import { STANDARD_LOOK } from './subtitleLook';
import { SubtitleLookStore } from './subtitleLookStore';

const open = (userId = 'anna') => new SubtitleLookStore(() => userId);
const getSize = (store: SubtitleLookStore) => store.getState().look.size;

describe('Where the look of subtitles is kept', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        localStorage.clear();
        server.records = {};
        server.isDown = false;
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('goes to the account, and from there to another device', async () => {
        const phone = open();
        phone.change({ size: 150 });
        phone.change({ size: 180 });
        expect(phone.getState().save).toBe('saving');
        await vi.runAllTimersAsync();
        expect(phone.getState().save).toBe('saved');

        localStorage.clear();
        const computer = open();
        expect(getSize(computer)).toBe(100);
        await computer.refresh();
        expect(getSize(computer)).toBe(180);
    });

    it('lets a device go its own way and come back', async () => {
        const store = open();
        store.change({ size: 150 });
        await vi.runAllTimersAsync();
        store.setDevice(true);
        expect(store.getState()).toMatchObject({ isDevice: true, look: { size: 150 } });
        store.change({ size: 60 });
        await vi.runAllTimersAsync();
        expect(JSON.parse(server.records.anna!)).toMatchObject({ size: 150 });

        await store.refresh();
        expect(getSize(store)).toBe(60);
        expect(getSize(open())).toBe(60);
        store.setDevice(false);
        expect(store.getState()).toMatchObject({ isDevice: false, look: { size: 150 } });
    });

    it('sends later what the server did not get', async () => {
        server.isDown = true;
        const store = open();
        store.change({ size: 200 });
        await vi.runAllTimersAsync();
        expect(store.getState().save).toBe('failed');

        server.isDown = false;
        server.records.anna = JSON.stringify({ size: 70 });
        const later = open();
        await later.refresh();
        expect(getSize(later)).toBe(200);
        expect(JSON.parse(server.records.anna)).toMatchObject({ size: 200 });
    });

    it('does not take an old answer over a new change', async () => {
        server.records.anna = JSON.stringify({ size: 70 });
        const store = open();
        const asked = store.refresh();
        store.change({ size: 200 });
        await asked;
        expect(getSize(store)).toBe(200);
    });

    it('keeps on this device what was chosen in the old settings', () => {
        localStorage.setItem('anna-localplayersubtitleappearance3', JSON.stringify({ textSize: 'large', verticalPosition: -3 }));
        localStorage.setItem('ben-localplayersubtitleappearance3', JSON.stringify({ textSize: '', verticalPosition: -3, aspectMode: 'contain' }));
        const store = open();
        expect(store.getState()).toMatchObject({ isDevice: true, look: { size: 130 } });
        expect(open('ben').getState()).toMatchObject({ isDevice: false, look: STANDARD_LOOK });

        store.setDevice(false);
        expect(open().getState()).toMatchObject({ isDevice: false, look: STANDARD_LOOK });
    });

    it('changes with whoever is signed in', () => {
        let userId = 'anna';
        const store = new SubtitleLookStore(() => userId);
        store.change({ size: 200 });
        userId = 'ben';
        expect(getSize(store)).toBe(100);
        userId = 'anna';
        expect(getSize(store)).toBe(200);
    });

    it('is only about the account for somebody who sets up another person', () => {
        localStorage.setItem('anna-pipflick-subtitlelook-device', JSON.stringify({ size: 60 }));
        const store = new SubtitleLookStore(() => 'anna', false);
        expect(store.getState().isDevice).toBe(false);
        store.setDevice(true);
        expect(store.getState().isDevice).toBe(false);
    });
});
