import { afterEach, describe, expect, it } from 'vitest';

import { spread } from './flexGap';

const box = (style: string, items = 3) => {
    document.body.innerHTML = `<div style="${style}">${'<i style="margin: 1px"></i>'.repeat(items)}</div>`;
    const element = document.body.firstElementChild as HTMLElement;
    return { element, items: Array.from(element.children) as HTMLElement[] };
};

describe('flexGap', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('stands between the items of a row, on top of what they have', () => {
        const { element, items } = box('display: flex; column-gap: 8px; row-gap: 8px');
        spread(element);
        expect(items.map(i => i.style.marginLeft)).toEqual([ '1px', '9px', '9px' ]);
        spread(element);
        expect(items.map(i => i.style.marginLeft)).toEqual([ '1px', '9px', '9px' ]);
    });

    it('stands between an icon and the words after it', () => {
        document.body.innerHTML = '<div style="display: flex; column-gap: 6px"><i></i> Play </div>';
        spread(document.body.firstElementChild as HTMLElement);
        expect(document.querySelector('i')!.style.marginRight).toBe('6px');
    });

    it('goes down in a column', () => {
        const { element, items } = box('display: flex; flex-direction: column; row-gap: 4px');
        spread(element);
        expect(items.map(i => i.style.marginTop)).toEqual([ '1px', '5px', '5px' ]);
    });

    it('leaves out what is hidden, and leaves a grid alone', () => {
        const { element, items } = box('display: flex; column-gap: 8px');
        items[0].style.display = 'none';
        spread(element);
        expect(items.map(i => i.style.marginLeft)).toEqual([ '1px', '1px', '9px' ]);
        element.style.display = 'grid';
        spread(element);
        expect(items.map(i => i.style.marginLeft)).toEqual([ '1px', '1px', '1px' ]);
    });
});
