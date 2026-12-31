import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('components/scrollManager', () => ({ default: { isEnabled: () => false } }));
vi.mock('components/layoutManager', () => ({ default: { tv: true } }));
vi.mock('scripts/keyboardNavigation', () => ({ isTextField: () => false }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));

import { findMark, findNearest, getMark } from './tvFocus';

const put = (html: string) => {
    document.body.innerHTML = html;
    for (const element of document.querySelectorAll('body *')) Object.defineProperty(element, 'offsetParent', { get: () => element.closest('.hide') ? null : document.body });
};
const get = (id: string) => document.getElementById(id)!;

describe('what was chosen on a page', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    const ROWS = '<div><button class="card" data-id="x"></button><button class="card" data-id="y"></button></div><div><button class="card" data-id="y"></button></div>';

    it('is found again in the same row after the page was built anew', () => {
        put(ROWS);
        const mark = getMark(document.querySelectorAll<HTMLElement>('[data-id="y"]')[1], document.body);
        put(ROWS);
        expect(findMark(mark, document.body)).toBe(document.querySelectorAll('[data-id="y"]')[1]);
    });

    it('is the same film in another row when its row is gone', () => {
        put(ROWS);
        const mark = getMark(document.querySelectorAll<HTMLElement>('[data-id="y"]')[1], document.body);
        put('<button class="card" data-id="y"></button>');
        expect(findMark(mark, document.body)).toBe(document.querySelector('[data-id="y"]'));
    });

    it('is not one of the buttons of a page that was left', () => {
        put('<button class="card" data-id="y"></button>');
        const mark = getMark(document.querySelector<HTMLElement>('.card')!, document.body);
        put('<div class="hide"><button class="btnUserRating" data-id="y"></button></div><button class="card" data-id="y"></button>');
        expect(findMark(mark, document.body, true)).toBe(document.querySelector('.card'));
    });

    it('waits for its own row while only another one is there', () => {
        put(ROWS);
        const mark = getMark(document.querySelectorAll<HTMLElement>('[data-id="y"]')[1], document.body);
        put('<button class="card" data-id="y"></button>');
        expect(findMark(mark, document.body, true)).toBeUndefined();
    });

    it('is counted when it has no name', () => {
        put('<button></button><button></button>');
        const mark = getMark(document.querySelectorAll('button')[1], document.body);
        put('<button></button><button></button><button></button>');
        expect(findMark(mark, document.body)).toBe(document.querySelectorAll('button')[1]);
    });

    it('is missing while the page loads', () => {
        put('<button id="a"></button>');
        const mark = getMark(get('a'), document.body);
        put('');
        expect(findMark(mark, document.body)).toBeUndefined();
    });
});

describe('findNearest', () => {
    it('takes what is closest to where it was', () => {
        const at = (left: number) => ({ getBoundingClientRect: () => ({ left, top: 0, width: 10, height: 10 }) }) as HTMLElement;
        const [ a, b ] = [ at(0), at(100) ];
        expect(findNearest([ a, b ], { left: 80, top: 0, width: 10, height: 10 })).toBe(b);
        expect(findNearest([], { left: 0, top: 0, width: 0, height: 0 })).toBeUndefined();
    });
});
