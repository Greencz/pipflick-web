import { describe, expect, it } from 'vitest';

import { getDefaultPicture, getPictureColor, PICTURE_COLORS } from './defaultPicture';

const ID = '3f2504e04f8941d39a0c0305e82c3301';

describe('getPictureColor', () => {
    it('is always the same for one person, however the id is written', () => {
        expect(getPictureColor(ID)).toBe(getPictureColor(ID));
        expect(getPictureColor('3F2504E0-4F89-41D3-9A0C-0305E82C3301')).toBe(getPictureColor(ID));
    });

    it('spreads people over all the colours', () => {
        const counts = new Map<string, number>();
        for (let i = 0; i < 800; i++) {
            const id = [1, 2, 3, 4].map(part => ((i + 1) * part * 2654435761 % 0x100000000).toString(16).padStart(8, '0')).join('');
            const color = getPictureColor(id);
            counts.set(color, (counts.get(color) ?? 0) + 1);
        }
        expect([...counts.keys()].sort()).toEqual([...PICTURE_COLORS].sort());
        expect(Math.min(...counts.values())).toBeGreaterThan(40);
    });

    it('has a colour for somebody without an id', () => {
        expect(PICTURE_COLORS).toContain(getPictureColor());
        expect(PICTURE_COLORS).toContain(getPictureColor(null));
    });
});

describe('getDefaultPicture', () => {
    it('is a drawing in the colour of the person', () => {
        const svg = decodeURIComponent(getDefaultPicture(ID).replace('data:image/svg+xml,', ''));
        const drawing = new DOMParser().parseFromString(svg, 'image/svg+xml');
        expect(drawing.querySelector('parsererror')).toBeNull();
        expect(drawing.querySelector('path')?.getAttribute('fill')).toBe(getPictureColor(ID));
    });

    it('can be put in the url() of a style, with or without quotes', () => {
        expect(getDefaultPicture(ID)).not.toMatch(/['"()\s]/);
    });
});
