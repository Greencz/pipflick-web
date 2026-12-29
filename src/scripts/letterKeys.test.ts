import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./browser', () => ({ default: {} }));
vi.mock('./inputManager', () => ({ default: {} }));
vi.mock('./settings/appSettings', () => ({ default: { enableGamepad: () => false } }));
vi.mock('components/layoutManager', () => ({ default: {} }));

import { enableLetterKeys, findLetterField } from './letterKeys';

const CHAT = '<section id="chat" data-own-keys data-own-letters><button id="send"></button><textarea id="message" data-takes-letters></textarea></section>';
const QUEUE = '<div id="queue" data-own-keys><button id="up"></button><input id="address" data-takes-letters></div>';

const put = (html: string) => {
    document.body.innerHTML = html;
};
const get = (id: string) => document.getElementById(id)!;

describe('letters while a panel is open', () => {
    const player = vi.fn();
    const press = (from: Element, key: string, init: KeyboardEventInit = {}) => {
        player.mockClear();
        from.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
        return player.mock.calls.length > 0;
    };

    beforeAll(() => {
        enableLetterKeys();
        document.addEventListener('keydown', player);
    });
    beforeEach(() => {
        // jsdom has no layout
        vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
            return (this.closest('[hidden]') ? [] : [ {} ]) as unknown as DOMRectList;
        });
        put(`<button id="open"></button>${CHAT}`);
    });
    afterEach(() => put(''));

    it('writes into the chat although the button has the focus', () => {
        get('open').focus();
        expect(press(get('open'), 'm')).toBe(false);
        expect(document.activeElement).toBe(get('message'));
    });

    it('does the same with no focus at all, digits, capitals and halves of letters', () => {
        for (const key of [ '5', 'K', ',', 'Dead' ]) {
            (document.activeElement as HTMLElement | null)?.blur();
            expect(press(document.body, key)).toBe(false);
            expect(document.activeElement).toBe(get('message'));
        }
    });

    it('leaves Space, the arrows and shortcuts of the browser alone', () => {
        for (const [ key, init ] of [ [ ' ' ], [ 'ArrowRight' ], [ 'Escape' ], [ 'f', { ctrlKey: true } ] ] as [ string, KeyboardEventInit? ][]) {
            expect(press(document.body, key, init)).toBe(true);
            expect(document.activeElement).toBe(document.body);
        }
    });

    it('pastes into the chat', () => {
        press(document.body, 'v', { ctrlKey: true });
        expect(document.activeElement).toBe(get('message'));
    });

    it('goes on after what is written already', () => {
        const message = get('message') as HTMLTextAreaElement;
        message.value = 'mam';
        message.setSelectionRange(0, 0);
        press(document.body, 'x');
        expect(message.selectionStart).toBe(3);
    });

    it('leaves the player its letters when nothing is open', () => {
        put(`<div hidden>${CHAT}</div>`);
        expect(press(document.body, 'm')).toBe(true);
        put(QUEUE);
        expect(press(document.body, 'm')).toBe(true);
    });

    it('takes them for a queue that somebody works in', () => {
        put(QUEUE);
        expect(press(get('up'), 'm')).toBe(false);
        expect(document.activeElement).toBe(get('address'));
    });

    it('swallows them where no field wants them', () => {
        put('<section data-own-letters><input id="name"></section>');
        expect(press(document.body, 'm')).toBe(false);
        expect(document.activeElement).toBe(document.body);
    });

    it('stays inside an open window', () => {
        put(`${CHAT}<div class="MuiModal-root"><button id="target"></button><input id="film" data-takes-letters></div>`);
        expect(findLetterField(get('target'))).toBe(get('film'));
        put(`${CHAT}<div class="dialogContainer"><div class="dialog opened"><button id="target"></button></div></div>`);
        expect(findLetterField(get('target'))).toBeUndefined();
    });

    it('never moves somebody out of the field they write in', () => {
        put(`<input id="search">${CHAT}`);
        expect(findLetterField(get('search'))).toBeUndefined();
    });

    it('waits for a field that is busy', () => {
        (get('message') as HTMLTextAreaElement).disabled = true;
        expect(findLetterField(document.body)).toBeNull();
    });
});
