import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getLinesAt, type Line, makeNodes, makeSubtitles, readLook } from './subtitles';

const line = (from: number, to: number, Text: string): Line => ({ Text, StartPositionTicks: from * 1e7, EndPositionTicks: to * 1e7 });
const toHtml = (text: string) => {
    const box = document.createElement('div');
    box.append(...makeNodes(text));
    return box.innerHTML;
};

describe('subtitles', () => {
    const lines = [ line(1, 3, 'one'), line(2, 4, 'two') ];

    it('shows everything that is said at a moment', () => {
        expect(getLinesAt(lines, 0.5)).toHaveLength(0);
        expect(getLinesAt(lines, 2.5).map(i => i.Text)).toEqual([ 'one', 'two' ]);
        expect(getLinesAt(lines, 3).map(i => i.Text)).toEqual([ 'two' ]);
    });

    it('follows a track that somebody moved', () => {
        expect(getLinesAt(lines, 2.5, 2000)).toHaveLength(0);
        expect(getLinesAt(lines, 3.5, 2000).map(i => i.Text)).toEqual([ 'one' ]);
    });

    it('keeps slanted, bold and underlined, and nothing else', () => {
        expect(toHtml('<i>so</i> <B>bold</B>')).toBe('<i>so</i> <b>bold</b>');
        expect(toHtml('{\\an8}up\\Ndown<br/>more')).toBe('up\ndown\nmore');
        expect(toHtml('<font color="red">red</font>')).toBe('red');
        expect(toHtml('<img src=x onerror=alert(1)>a<script>b</script>')).toBe('ab');
        expect(toHtml('<i onclick="x">a</i>')).toBe('<i>a</i>');
        expect(toHtml('1 < 2 & </i>3')).toBe('1 &lt; 2 &amp; 3');
    });

    it('has a look even when the sender sends nothing', () => {
        expect(readLook(undefined, undefined)).toEqual(readLook(undefined, {}));
        expect(readLook({ height: 'x' }, undefined)).toHaveProperty('height');
    });

    describe('on the screen', () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });
        afterEach(() => {
            vi.useRealTimers();
        });

        it('come and go with the time, and with the track', () => {
            const box = document.createElement('div');
            const text = box.appendChild(document.createElement('div'));
            let time = 0;
            const subtitles = makeSubtitles(box, () => time);
            subtitles.set(lines);
            time = 1.5;
            vi.advanceTimersByTime(100);
            expect(text.textContent).toBe('one');
            expect(text.hidden).toBe(false);
            time = 5;
            vi.advanceTimersByTime(100);
            expect(text.hidden).toBe(true);
            time = 1.5;
            vi.advanceTimersByTime(100);
            subtitles.set([]);
            expect(text.textContent).toBe('');
            expect(vi.getTimerCount()).toBe(0);
        });
    });
});
