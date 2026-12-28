import { describe, expect, it } from 'vitest';

import { getBehindSeconds, projectPosition } from './presence';

describe('getBehindSeconds', () => {
    it('counts small differences as together', () => {
        expect(getBehindSeconds(10000, 9500)).toBe(0);
        expect(getBehindSeconds(10000, 7000)).toBe(3);
        expect(getBehindSeconds(10000, 12000)).toBe(-2);
    });
});

describe('projectPosition', () => {
    it('moves on only while the picture moves', () => {
        const status = { PositionTicks: 50000000, IsPlaying: true, IsStalled: false };
        expect(projectPosition(status, 1500)).toBe(6500);
        expect(projectPosition({ ...status, IsStalled: true }, 1500)).toBe(5000);
        expect(projectPosition({ ...status, IsPlaying: false }, 1500)).toBe(5000);
        expect(projectPosition(status, -300)).toBe(5000);
    });
});
