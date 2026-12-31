import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const layout = vi.hoisted(() => ({ tv: true }));
const browser = vi.hoisted((): { vega?: boolean } => ({}));

vi.mock('./browser', () => ({ default: browser }));
vi.mock('./inputManager', () => ({ default: {} }));
vi.mock('./settings/appSettings', () => ({ default: { enableGamepad: () => false } }));
vi.mock('components/layoutManager', () => ({ default: layout }));

import { enableTvKeyboard } from './tvKeyboard';

const get = (id: string) => document.getElementById(id)!;
const mode = (id: string) => get(id).getAttribute('inputmode');

describe('the keyboard of a TV', () => {
    const sent = vi.fn();
    const ok = (id: string) => get(id).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));

    beforeAll(() => {
        enableTvKeyboard();
        document.addEventListener('keydown', sent);
    });

    beforeEach(() => {
        layout.tv = true;
        sent.mockClear();
        document.body.innerHTML = '<input id="a"><input id="code" inputmode="numeric"><input id="day" type="date"><input id="list" role="combobox"><textarea id="text"></textarea><button id="b"></button>';
    });

    it('waits when a field is only reached', () => {
        get('a').focus();
        expect(mode('a')).toBe('none');
    });

    it('comes with OK, which sends nothing yet', () => {
        get('a').focus();
        ok('a');
        expect(mode('a')).toBeNull();
        expect(document.activeElement).toBe(get('a'));
        expect(sent).not.toHaveBeenCalled();
        ok('a');
        expect(sent).toHaveBeenCalledTimes(1);
    });

    it('comes with A on the gamepad of an Xbox', () => {
        get('a').focus();
        get('a').dispatchEvent(new KeyboardEvent('keydown', { keyCode: 195, bubbles: true, cancelable: true }));
        expect(mode('a')).toBeNull();
        expect(sent).not.toHaveBeenCalled();
    });

    it('goes when something is sent, but not for a new line', async () => {
        get('a').focus();
        ok('a');
        ok('a');
        await new Promise(resolve => setTimeout(resolve));
        expect(mode('a')).toBe('none');

        get('text').focus();
        ok('text');
        ok('text');
        await new Promise(resolve => setTimeout(resolve));
        expect(mode('text')).toBeNull();
        get('text').addEventListener('keydown', e => e.preventDefault());
        ok('text');
        await new Promise(resolve => setTimeout(resolve));
        expect(mode('text')).toBe('none');
    });

    it('is the one the field asks for', () => {
        get('code').focus();
        expect(mode('code')).toBe('none');
        ok('code');
        expect(mode('code')).toBe('numeric');
    });

    it('leaves a field as it was', () => {
        get('code').focus();
        get('b').focus();
        expect(mode('code')).toBe('numeric');
        get('a').focus();
        get('b').focus();
        expect(get('a').outerHTML).toBe('<input id="a">');
    });

    it('waits again after it was closed', () => {
        get('a').focus();
        ok('a');
        window.innerHeight = 300;
        window.dispatchEvent(new Event('resize'));
        expect(mode('a')).toBeNull();
        window.innerHeight = 720;
        window.dispatchEvent(new Event('resize'));
        expect(mode('a')).toBe('none');
    });

    it('lets a field with a list open it', () => {
        get('list').focus();
        ok('list');
        expect(mode('list')).toBeNull();
        expect(sent).toHaveBeenCalledTimes(1);
    });

    it('has nothing to do with days, or with a phone and a computer', () => {
        get('day').focus();
        expect(mode('day')).toBeNull();
        layout.tv = false;
        get('a').focus();
        expect(mode('a')).toBeNull();
    });
});

describe('the keyboard of a Fire TV with Vega', () => {
    const onSubmit = vi.fn((e: Event) => e.preventDefault());
    const press = (charCode: number) => [ 'keydown', 'keypress', 'keyup' ].forEach(type => {
        get('a').dispatchEvent(new KeyboardEvent(type, { key: 'Enter', keyCode: 13, charCode: type === 'keypress' ? charCode : 0, bubbles: true, cancelable: true }));
    });

    beforeAll(() => {
        browser.vega = true;
        enableTvKeyboard();
    });

    beforeEach(() => {
        layout.tv = true;
        onSubmit.mockClear();
        document.body.innerHTML = '<form id="form"><input id="a"><button type="button"></button><button type="submit"></button></form>';
        get('form').addEventListener('submit', onSubmit);
        get('a').focus();
    });

    it('waits by itself, because OK on a field never comes here', () => {
        expect(mode('a')).toBeNull();
    });

    it('sends the form with Go', () => {
        press(0);
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('leaves it to the browser or to the page when they do it', () => {
        press(13);
        get('a').addEventListener('keydown', e => e.preventDefault());
        press(0);
        expect(onSubmit).not.toHaveBeenCalled();
    });
});
