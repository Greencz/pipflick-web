import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./browser', () => ({ default: {} }));
vi.mock('./inputManager', () => ({ default: {} }));
vi.mock('./settings/appSettings', () => ({ default: { enableGamepad: () => false } }));
vi.mock('components/layoutManager', () => ({ default: {} }));

import { enableLetterKeys } from './letterKeys';
import { enableWriting, finishWriting, isWriting, quietKeys } from './writing';

const get = (id: string) => document.getElementById(id)!;

describe('writing', () => {
    const player = vi.fn();
    let now = 100000;

    /** Presses a key at this moment. Returns the event. */
    const press = (from: Element, key: string, init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true, ...init });
        Object.defineProperty(event, 'timeStamp', { value: now });
        player.mockClear();
        from.dispatchEvent(event);
        return event;
    };
    const reachesPlayer = (key: string, init?: KeyboardEventInit) => {
        press(document.activeElement ?? document.body, key, init);
        return player.mock.calls.length > 0;
    };
    const type = (id: string, text: string) => {
        const field = get(id) as HTMLInputElement;
        field.focus();
        for (const key of text) {
            press(field, key);
            field.value += key;
            now += 120;
        }
    };
    const openPlayer = () => {
        document.body.innerHTML = '<button id="play"></button>';
        window.location.hash = '#/video';
    };

    beforeAll(() => {
        enableWriting();
        enableLetterKeys();
        document.addEventListener('keydown', player);
    });
    beforeEach(() => {
        now += 1000000;
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        vi.spyOn(performance, 'now').mockImplementation(() => now);
        vi.spyOn(FocusEvent.prototype, 'timeStamp', 'get').mockImplementation(() => now);
        vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(() => [ {} ] as unknown as DOMRectList);
        window.location.hash = '#/search';
        document.body.innerHTML = '<input id="search"><button id="other"></button>';
    });
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('lasts as long as there is something in the field, and a moment after it was left', () => {
        expect(isWriting()).toBe(false);
        type('search', 'mad');
        now += 25000;
        expect(isWriting()).toBe(true);
        get('search').blur();
        expect(isWriting()).toBe(false);
        type('search', 'x');
        get('search').blur();
        now += 2000;
        expect(isWriting()).toBe(true);
        now += 3000;
        expect(isWriting()).toBe(false);
    });

    it('is over when the text was left alone, and not while somebody scrolls', () => {
        type('search', 'mad');
        now += 25000;
        const scroll = new Event('wheel', { bubbles: true });
        Object.defineProperty(scroll, 'timeStamp', { value: now });
        document.body.dispatchEvent(scroll);
        now += 25000;
        expect(isWriting()).toBe(true);
        now += 6000;
        expect(isWriting()).toBe(false);
    });

    it('begins with going to a field, and gives up when nothing comes', () => {
        get('search').focus();
        expect(isWriting()).toBe(true);
        now += 11000;
        expect(isWriting()).toBe(false);
    });

    it('is over a moment after Enter, and at once when somebody asks for the film', () => {
        type('search', 'mad');
        press(get('search'), 'Enter');
        expect(isWriting()).toBe(true);
        now += 5000;
        expect(isWriting()).toBe(false);
        type('search', 'max');
        finishWriting();
        expect(isWriting()).toBe(false);
        type('search', '!');
        expect(isWriting()).toBe(true);
    });

    it('keeps the rest of a word from the player', () => {
        type('search', 'jum');
        openPlayer();
        for (const key of 'anji film 7') {
            expect(reachesPlayer(key)).toBe(false);
            now += 400;
        }
        expect(reachesPlayer('Enter')).toBe(false);
        expect(press(document.body, 'ArrowRight').defaultPrevented).toBe(true);
        now += 1600;
        expect(reachesPlayer('m')).toBe(true);
    });

    it('believes the time of the key when the browser hands it over late', () => {
        type('search', 'jum');
        openPlayer();
        const event = new KeyboardEvent('keydown', { key: 'm', bubbles: true });
        Object.defineProperty(event, 'timeStamp', { value: now });
        now += 5000;
        player.mockClear();
        document.body.dispatchEvent(event);
        expect(player).not.toHaveBeenCalled();
    });

    it('gives the keys back after a click, Escape or Tab', () => {
        for (const end of [ () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })), () => press(document.body, 'Escape'), () => press(document.body, 'Tab') ]) {
            window.location.hash = '#/search';
            document.body.innerHTML = '<input id="search">';
            type('search', 'jum');
            openPlayer();
            end();
            expect(reachesPlayer('k')).toBe(true);
        }
    });

    it('leaves the keys to whoever was in no field when the player opened by itself', () => {
        openPlayer();
        quietKeys();
        now += 200;
        expect(reachesPlayer('k')).toBe(true);
    });

    it('lets a key through that is pressed again and again, and every key after a while', () => {
        for (const keys of [ '   ', ' k'.repeat(12) ]) {
            window.location.hash = '#/search';
            document.body.innerHTML = '<input id="search">';
            get('search').focus();
            quietKeys();
            openPlayer();
            const answers = [ ...keys ].map(key => {
                now += 1000;
                return reachesPlayer(key);
            });
            expect(answers[0]).toBe(false);
            expect(answers.at(-1)).toBe(true);
        }
    });

    it('waits for a quiet keyboard after a field, however long they were thinking', () => {
        get('search').focus();
        now += 12000;
        quietKeys();
        openPlayer();
        now += 7000;
        expect(reachesPlayer('m')).toBe(false);
        now += 500;
        expect(reachesPlayer('k')).toBe(false);
        now += 1600;
        expect(reachesPlayer('k')).toBe(true);
        window.location.hash = '#/search';
        document.body.innerHTML = '<input id="search">';
        get('search').focus();
        finishWriting();
        quietKeys();
        openPlayer();
        expect(reachesPlayer('k')).toBe(true);
    });

    it('leaves the browser, the remote control and other pages alone', () => {
        type('search', 'jum');
        openPlayer();
        expect(reachesPlayer('r', { ctrlKey: true })).toBe(true);
        expect(reachesPlayer('MediaPlayPause')).toBe(true);
        window.location.hash = '#/home';
        expect(reachesPlayer('m')).toBe(true);
    });

    it('goes on in a chat that moved to the next film, also with a space', () => {
        document.body.innerHTML = '<section data-own-keys data-own-letters><textarea id="chat" data-takes-letters></textarea></section>';
        window.location.hash = '#/video';
        type('chat', 'mad');
        window.location.hash = '#/watch';
        document.body.innerHTML = '<section data-own-keys data-own-letters><textarea id="chat" data-takes-letters></textarea></section>';
        const event = press(document.body, ' ');
        expect(player).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(get('chat'));
    });
});
