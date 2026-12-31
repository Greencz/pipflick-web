import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('components/scrollManager', () => ({ default: { isEnabled: () => false } }));
vi.mock('components/layoutManager', () => ({ default: { tv: true } }));
vi.mock('scripts/keyboardNavigation', () => ({ isTextField: () => false }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));

import { findMark, findNearest, getMark, tvFocus } from './tvFocus';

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

describe('going back', () => {
    const PAGE = '<main><div class="itemsContainer"><button id="a" data-id="1"></button><button id="b" data-id="2"></button></div></main>';
    const press = () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

    beforeEach(() => {
        vi.useFakeTimers();
        put(PAGE);
        tvFocus.start();
        tvFocus.onPage('/home', false);
        vi.advanceTimersByTime(200);
        press();
        get('b').focus();
        put('<main><button id="play"></button></main>');
        tvFocus.onPage('/details', false);
        vi.advanceTimersByTime(200);
        put(PAGE);
        tvFocus.onPage('/home', true);
        vi.advanceTimersByTime(200);
    });

    afterEach(() => {
        tvFocus.stop();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('chooses the same film', () => {
        expect(document.activeElement).toBe(get('b'));
    });

    it('stays there when the page chooses its first film later', () => {
        get('a').focus();
        expect(document.activeElement).toBe(get('b'));
    });

    it('finds it again when its row is loaded once more', () => {
        put(PAGE);
        vi.advanceTimersByTime(200);
        expect(document.activeElement).toBe(get('b'));
    });

    it('lets somebody go on as soon as a key is pressed', () => {
        press();
        get('a').focus();
        vi.advanceTimersByTime(1000);
        expect(document.activeElement).toBe(get('a'));
    });

    it('lets go after a while', () => {
        vi.advanceTimersByTime(5000);
        get('a').focus();
        expect(document.activeElement).toBe(get('a'));
    });
});

describe('a card over the page', () => {
    const FILMS = '<div class="itemsContainer"><button id="film" data-id="1"></button></div>';
    const CARD = '<div data-tv-card><button id="yes"></button><button id="no"></button></div>';

    beforeEach(() => {
        vi.useFakeTimers();
        tvFocus.start();
    });

    afterEach(() => {
        tvFocus.stop();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('gets the choice once the page is ready, although it was there first', () => {
        put(`<main></main>${CARD}`);
        tvFocus.onPage('/home', false);
        vi.advanceTimersByTime(1000);
        document.querySelector('main')!.innerHTML = FILMS;
        Object.defineProperty(get('film'), 'offsetParent', { get: () => document.body });
        vi.advanceTimersByTime(3000);
        expect(document.activeElement).toBe(get('yes'));
    });

    it('is offered only once', () => {
        put(`<main>${FILMS}</main>${CARD}`);
        tvFocus.onPage('/home', false);
        vi.advanceTimersByTime(2000);
        expect(document.activeElement).toBe(get('yes'));
        get('film').focus();
        vi.advanceTimersByTime(5000);
        expect(document.activeElement).toBe(get('film'));
    });
});

describe('a menu', () => {
    afterEach(() => {
        tvFocus.stop();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('keeps the entry that the arrows chose', () => {
        vi.useFakeTimers();
        put('<main></main><div class="MuiModal-root"><a href="#1" id="first" role="menuitem" tabindex="0"></a><a href="#2" id="second" role="menuitem" tabindex="-1"></a></div>');
        tvFocus.start();
        vi.advanceTimersByTime(1000);
        expect(document.activeElement).toBe(get('first'));
        get('second').focus();
        vi.advanceTimersByTime(1000);
        expect(document.activeElement).toBe(get('second'));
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
