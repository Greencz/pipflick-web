import { afterEach, describe, expect, it } from 'vitest';

import { canWriteWithPhone, getFieldName, getWriteAddress, readWriteAddress } from './phoneText';

const make = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector<HTMLInputElement>('input, textarea, button')!;
};

afterEach(() => {
    document.body.innerHTML = '';
});

describe('canWriteWithPhone', () => {
    it.each([ '<input>', '<input type="search">', '<input type="url">', '<textarea></textarea>' ])('%s', html => {
        expect(canWriteWithPhone(make(html))).toBe(true);
    });

    it.each([ '<input type="password">', '<input type="date">', '<input type="checkbox">', '<input readonly>', '<button></button>' ])('never %s', html => {
        expect(canWriteWithPhone(make(html))).toBe(false);
    });

    it('is no when nothing is chosen', () => {
        expect(canWriteWithPhone(null)).toBe(false);
    });
});

describe('getFieldName', () => {
    it('takes what the page calls it', () => {
        expect(getFieldName(make('<input aria-label="Message" placeholder="x">'))).toBe('Message');
        expect(getFieldName(make('<label>Name of the list<input></label>'))).toBe('Name of the list');
        expect(getFieldName(make('<input placeholder="Search">'))).toBe('Search');
        expect(getFieldName(make('<input>'))).toBe('');
    });
});

describe('the address on the phone', () => {
    it('comes back as it was', () => {
        const address = getWriteAddress('https://films.example.com/web/index.html?a#/search', 'https://films.example.com', 'abc123', 'Hledat & najít');
        expect(address.startsWith('https://films.example.com/web/index.html#/write?')).toBe(true);
        expect(readWriteAddress(new URLSearchParams(address.split('?')[1]))).toEqual({ sessionId: 'abc123', name: 'Hledat & najít' });
    });

    it('leads to the server when an app brings its own pages', () => {
        expect(getWriteAddress('file:///app/index.html#/search', 'https://films.example.com/', 'a', '')).toBe('https://films.example.com/web/#/write?to=a');
    });
});
