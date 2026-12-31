import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./scrollManager', () => ({ default: { isEnabled: () => false } }));

import focusManager from './focusManager';

/** Puts elements where their data-at says: left, top, width, height. The test browser lays nothing out. */
const put = (html: string) => {
    document.body.innerHTML = html;
    for (const element of document.querySelectorAll<HTMLElement>('body *')) {
        const [ left, top, width, height ] = (element.dataset.at ?? '0 0 0 0').split(' ').map(Number);
        element.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
        Object.defineProperty(element, 'offsetParent', { get: () => element.closest('.hide') ? null : document.body });
    }
};
const get = (id: string) => document.getElementById(id)!;
const from = (id: string) => {
    get(id).focus();
    expect(document.activeElement?.id).toBe(id);
    return get(id);
};
const chosen = () => document.activeElement?.id;

const PAGE = `
    <main>
        <div class="focuscontainer-x">
            <button id="a1" data-at="100 100 80 40"></button><button id="a2" data-at="200 100 80 40"></button>
        </div>
        <div class="focuscontainer-x">
            <button id="b1" data-at="100 200 80 40"></button><button id="b2" data-at="200 200 80 40"></button>
        </div>
    </main>
    <nav data-tv-menu class="focuscontainer">
        <a id="search" href="#/search" data-at="0 90 60 40"></a>
        <a id="home" href="#/home" aria-current="page" data-at="0 190 60 40"></a>
        <a id="more" href="#/more" data-at="0 300 60 40"></a>
    </nav>`;

describe('focusManager', () => {
    beforeEach(() => {
        // Nothing is loaded that hides anything
        document.head.innerHTML = '';
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('moves within a row and between rows', () => {
        put(PAGE);
        focusManager.moveRight(from('a1'));
        expect(chosen()).toBe('a2');
        focusManager.moveDown(get('a2'));
        expect(chosen()).toBe('b2');
        focusManager.moveRight(get('b2'));
        expect(chosen()).toBe('b2');
    });

    it('goes left from the first of a row to the entry of this page in the menu', () => {
        put(PAGE);
        focusManager.moveLeft(from('a2'));
        expect(chosen()).toBe('a1');
        focusManager.moveLeft(get('a1'));
        expect(chosen()).toBe('home');
    });

    it('never falls into the menu on the way down, nor out of it', () => {
        put(PAGE);
        focusManager.moveDown(from('b1'));
        expect(chosen()).toBe('b1');
        focusManager.moveDown(from('home'));
        expect(chosen()).toBe('more');
    });

    it('passes what is folded away, and can unfold it', () => {
        put(`
            <button id="above" data-at="0 0 80 40"></button>
            <details>
                <summary id="more" data-at="0 50 80 40"></summary>
                <div><button id="folded" data-at="0 100 80 40"></button></div>
            </details>
            <button id="below" data-at="0 150 80 40"></button>`);
        focusManager.moveDown(from('above'));
        expect(chosen()).toBe('more');
        focusManager.moveDown(get('more'));
        expect(chosen()).toBe('below');
        document.querySelector('details')!.open = true;
        focusManager.moveUp(get('below'));
        expect(chosen()).toBe('folded');
    });

    it('stays in the row sideways, even when another one is nearer', () => {
        put(`
            <button id="day" data-at="100 0 80 40"></button>
            <button id="less" data-at="80 50 50 50"></button><button id="more" data-at="300 50 50 50"></button>`);
        focusManager.moveRight(from('less'));
        expect(chosen()).toBe('more');
        focusManager.moveLeft(get('more'));
        expect(chosen()).toBe('less');
    });

    it('goes to a slider wherever its knob is', () => {
        put(`
            <button id="above" data-at="0 0 80 40"></button>
            <span class="MuiSlider-root" data-at="0 50 400 20"><input id="slider" type="range" data-at="380 50 20 20"></span>
            <button id="below" data-at="0 100 80 40"></button>`);
        focusManager.moveDown(from('above'));
        expect(chosen()).toBe('slider');
        focusManager.moveDown(get('slider'));
        expect(chosen()).toBe('below');
    });

    it('starts on the page and not in the menu', () => {
        put(PAGE);
        focusManager.moveDown(document.body);
        expect(chosen()).toBe('a1');
    });

    it('stays in the window on top', () => {
        put(PAGE + `
            <div class="MuiModal-root MuiModal-hidden"><button id="closed" data-at="100 150 80 40"></button></div>
            <div class="MuiDialog-root MuiModal-root">
                <button id="yes" data-at="100 120 80 40"></button><button id="no" data-at="200 120 80 40"></button>
            </div>`);
        focusManager.moveDown(from('a1'));
        expect(chosen()).toBe('yes');
        focusManager.moveRight(get('yes'));
        expect(chosen()).toBe('no');
        focusManager.moveDown(get('no'));
        expect(chosen()).toBe('no');
        focusManager.moveLeft(from('yes'));
        expect(chosen()).toBe('yes');
    });

    it('leaves a window alone that is closing', () => {
        put(PAGE + '<div class="MuiModal-root" aria-hidden="true"><button id="old" data-at="100 150 80 40"></button></div>');
        focusManager.moveDown(from('a1'));
        expect(chosen()).toBe('b1');
    });

    it('reaches what only works like a button', () => {
        put(`
            <button id="a" data-at="0 0 80 40"></button>
            <div id="off" role="button" tabindex="0" aria-disabled="true" data-at="0 50 80 40"></div>
            <div id="chip" role="button" tabindex="0" data-at="0 100 80 40"></div>
            <div id="select" role="combobox" tabindex="0" data-at="0 200 80 40"></div>`);
        focusManager.moveDown(from('a'));
        expect(chosen()).toBe('chip');
        focusManager.moveDown(get('chip'));
        expect(chosen()).toBe('select');
    });

    it('skips what the browser would refuse', () => {
        put(`
            <button id="a" data-at="0 0 80 40"></button>
            <div inert><button id="covered" data-at="0 50 80 40"></button></div>
            <button id="unseen" style="visibility: hidden" data-at="0 100 80 40"></button>
            <button id="b" data-at="0 200 80 40"></button>`);
        focusManager.moveDown(from('a'));
        expect(chosen()).toBe('b');
    });
});
