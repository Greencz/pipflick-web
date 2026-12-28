// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { makeRoomForControls } from './controlsRoom';

describe('makeRoomForControls', () => {
    it('keeps the room only while the controls are shown', async () => {
        document.body.innerHTML = '<div class="videoOsdBottom"><div class="osdControls"></div></div>';
        const bar = document.querySelector<HTMLElement>('.videoOsdBottom')!;
        bar.getBoundingClientRect = () => ({ bottom: 800 }) as DOMRect;
        bar.firstElementChild!.getBoundingClientRect = () => ({ top: 679.6 }) as DOMRect;
        const getRoom = () => document.documentElement.style.getPropertyValue('--osd-room');

        const stop = makeRoomForControls(bar);
        expect(getRoom()).toBe('120px');
        bar.classList.add('videoOsdBottom-hidden');
        await Promise.resolve();
        expect(getRoom()).toBe('0px');
        bar.classList.remove('videoOsdBottom-hidden');
        await Promise.resolve();
        expect(getRoom()).toBe('120px');

        stop();
        expect(getRoom()).toBe('');
    });
});
