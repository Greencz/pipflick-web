import { describe, expect, it } from 'vitest';

import { getBufferedSeconds, getCatchUpRate, getCoarseRate } from './catchUp';

describe('getCatchUpRate', () => {
    it('leaves small differences alone, but finishes what it started', () => {
        expect(getCatchUpRate(100, 1, 30)).toBe(1);
        expect(getCatchUpRate(100, 1.05, 30)).toBe(1.05);
        expect(getCatchUpRate(30, 1.05, 30)).toBe(1);
    });

    it('goes faster the further behind, within limits', () => {
        expect(getCatchUpRate(300, 1, 30)).toBe(1.05);
        expect(getCatchUpRate(1200, 1, 30)).toBe(1.15);
        expect(getCatchUpRate(60000, 1, 30)).toBe(1.25);
    });

    it('slows down when ahead', () => {
        expect(getCatchUpRate(-300, 1, 30)).toBe(0.95);
        expect(getCatchUpRate(-60000, 1, 30)).toBe(0.85);
    });

    it('does not run into the end of what is loaded', () => {
        expect(getCatchUpRate(5000, 1.25, 1)).toBe(1);
        expect(getCatchUpRate(-5000, 1, 1)).toBe(0.85);
    });
});

describe('getBufferedSeconds', () => {
    it('counts from the current position', () => {
        const ranges = [ [ 0, 10 ], [ 50, 80 ] ];
        const video = {
            currentTime: 55,
            buffered: { length: 2, start: (i: number) => ranges[i][0], end: (i: number) => ranges[i][1] }
        } as unknown as HTMLVideoElement;
        expect(getBufferedSeconds(video)).toBe(25);
        expect(getBufferedSeconds({ ...video, currentTime: 20 } as HTMLVideoElement)).toBe(0);
        expect(getBufferedSeconds(null)).toBe(0);
    });
});

describe('getCoarseRate()', () => {
    it('leaves small distances alone', () => {
        expect(getCoarseRate(200, 1)).toBe(1);
        expect(getCoarseRate(-300, 1)).toBe(1);
    });

    it('goes on until it is close', () => {
        expect(getCoarseRate(500, 1)).toBe(1.25);
        expect(getCoarseRate(200, 1.25)).toBe(1.25);
        expect(getCoarseRate(50, 1.25)).toBe(1);
        expect(getCoarseRate(-500, 1)).toBe(0.75);
        expect(getCoarseRate(-200, 0.75)).toBe(0.75);
    });

    it('does not swing to the other side', () => {
        expect(getCoarseRate(-150, 1.25)).toBe(1);
        expect(getCoarseRate(150, 0.75)).toBe(1);
    });
});
