import { describe, expect, it } from 'vitest';

import { getCurrentEntry } from './menuEntries';

const FILMS = '/movies?topParentId=a1&collectionType=movies';
const OTHER = '/list?parentId=b2&serverId=c3';

describe('getCurrentEntry', () => {
    it('finds the page itself', () => {
        expect(getCurrentEntry('/search?query=x', [])).toBe('/search');
        expect(getCurrentEntry('/home', [])).toBe('/home');
        expect(getCurrentEntry('/discover', [])).toBe('/discover');
    });

    it('finds the library, whichever of its tabs is open', () => {
        expect(getCurrentEntry('/movies?topParentId=a1&collectionType=movies&tab=1', [ OTHER, FILMS ])).toBe(FILMS);
        expect(getCurrentEntry('/list?parentId=b2', [ FILMS, OTHER ])).toBe(OTHER);
    });

    it('puts the rest behind More, and films under home', () => {
        expect(getCurrentEntry('/home?tab=1', [])).toBe('more');
        expect(getCurrentEntry('/mypreferencesdisplay', [])).toBe('more');
        expect(getCurrentEntry('/details?id=f', [ FILMS ])).toBe('/home');
    });
});
