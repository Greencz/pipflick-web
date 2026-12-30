import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bringText, keepText } from './keptText';

const page = (html: string, hash = '#/search') => {
    window.location.hash = hash;
    document.body.innerHTML = html;
    return document.querySelector<HTMLInputElement>('input, textarea')!;
};

describe('text of a page that a film took away', () => {
    beforeEach(() => {
        page('');
    });

    it('comes back into the same empty field, once', () => {
        const field = page('<input aria-label="Search">');
        bringText(field);
        field.value = 'half a wo';
        keepText(field);
        const next = page('<input aria-label="Search">', '#/search?query=');
        const onInput = vi.fn();
        next.addEventListener('input', onInput);
        expect(bringText(next)).toBe(true);
        expect(next.value).toBe('half a wo');
        expect(onInput).toHaveBeenCalledOnce();
        next.value = '';
        expect(bringText(next)).toBe(false);
    });

    it('stays away from other fields and pages, and from what is there already', () => {
        const field = page('<input aria-label="Search">');
        bringText(field);
        field.value = 'half a wo';
        keepText(field);
        expect(bringText(page('<input aria-label="Name">'))).toBe(false);
        expect(bringText(page('<input aria-label="Search">', '#/home'))).toBe(false);
        const filled = page('<input aria-label="Search" value="new">');
        expect(bringText(filled)).toBe(true);
        expect(filled.value).toBe('new');
    });

    it('does not keep what only finds something in a list', () => {
        const field = page('<input aria-label="Search" data-keep-text="off">');
        bringText(field);
        field.value = 'spa';
        keepText(field);
        expect(bringText(page('<input aria-label="Search" data-keep-text="off">'))).toBe(false);
    });

    it('never keeps a password', () => {
        const field = page('<input type="password" aria-label="Password">');
        bringText(field);
        field.value = 'secret';
        keepText(field);
        const next = page('<input type="password" aria-label="Password">');
        expect(bringText(next)).toBe(false);
        expect(next.value).toBe('');
    });
});
