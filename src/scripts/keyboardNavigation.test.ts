import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./browser', () => ({ default: {} }));
vi.mock('./inputManager', () => ({ default: {} }));
vi.mock('./settings/appSettings', () => ({ default: { enableGamepad: () => false } }));
vi.mock('../components/layoutManager', () => ({ default: {} }));

import { hasOwnKeys, isPageInUse, isTextField } from './keyboardNavigation';

const element = (tagName: string, type?: string) => ({ tagName, type, isContentEditable: false }) as unknown as Element;

describe('isTextField', () => {
    it('knows where somebody types', () => {
        expect(isTextField(element('INPUT', 'text'))).toBe(true);
        expect(isTextField(element('INPUT', 'search'))).toBe(true);
        expect(isTextField(element('TEXTAREA'))).toBe(true);
    });

    it('leaves the keys to the player on buttons and sliders', () => {
        expect(isTextField(element('INPUT', 'range'))).toBe(false);
        expect(isTextField(element('INPUT', 'checkbox'))).toBe(false);
        expect(isTextField(element('BUTTON'))).toBe(false);
        expect(isTextField(null as unknown as Element)).toBe(false);
    });
});

describe('hasOwnKeys', () => {
    const put = (html: string) => {
        document.body.innerHTML = html;
        return document.querySelector('#target')!;
    };

    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('leaves the page its keys', () => {
        expect(hasOwnKeys(put('<div class="page"><button id="target"></button></div>'))).toBe(false);
        expect(hasOwnKeys(document.body)).toBe(false);
    });

    it('takes them for fields, panels, menus and dialogs', () => {
        expect(hasOwnKeys(put('<input id="target" type="text">'))).toBe(true);
        expect(hasOwnKeys(put('<select id="target"></select>'))).toBe(true);
        expect(hasOwnKeys(put('<section data-own-keys><button id="target"></button></section>'))).toBe(true);
        expect(hasOwnKeys(put('<div class="MuiPopover-root MuiModal-root"><li id="target"></li></div>'))).toBe(true);
        expect(hasOwnKeys(put('<div class="dialogContainer"><div class="dialog"><button id="target"></button></div></div>'))).toBe(true);
    });

    it('takes them for an open dialog after a click on its text', () => {
        put('<div class="dialogContainer"><div class="dialog opened">Text</div></div>');
        expect(hasOwnKeys(document.body)).toBe(true);
    });

    it('takes them for an open window when the focus is outside of it', () => {
        put('<div class="MuiDialog-root MuiModal-root"><p>Text</p></div>');
        expect(hasOwnKeys(document.body)).toBe(true);
        put('<div class="MuiDialog-root MuiModal-root MuiModal-hidden"></div>');
        expect(hasOwnKeys(document.body)).toBe(false);
    });

    it('does not lock a player out of its own dialog', () => {
        const target = put('<div class="dialogContainer"><div class="dialog opened"><button id="target"></button><div data-own-keys><i></i></div></div></div>');
        const own = document.querySelector('.dialog')!;
        expect(hasOwnKeys(target, own)).toBe(false);
        expect(hasOwnKeys(document.body, own)).toBe(false);
        expect(hasOwnKeys(document.querySelector('i')!, own)).toBe(true);
    });
});

describe('isPageInUse', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('is free while somebody only looks', () => {
        document.body.innerHTML = '<button></button><div class="MuiModal-root MuiModal-hidden"></div>';
        document.querySelector('button')!.focus();
        expect(isPageInUse()).toBe(false);
    });

    it('is in use while somebody types or has a window open', () => {
        document.body.innerHTML = '<input type="text">';
        document.querySelector('input')!.focus();
        expect(isPageInUse()).toBe(true);
        document.body.innerHTML = '<div class="MuiDialog-root MuiModal-root"><p>Text</p></div>';
        expect(isPageInUse()).toBe(true);
        document.body.innerHTML = '<div class="dialogContainer"><div class="dialog opened"></div></div>';
        expect(isPageInUse()).toBe(true);
    });
});
