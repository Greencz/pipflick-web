import { describe, expect, it } from 'vitest';

import { getBehindSeconds, getOwnPosition, isWaitingForJump, projectPosition } from './presence';

describe('getBehindSeconds', () => {
    it('counts small differences as together', () => {
        expect(getBehindSeconds(10000, 9500)).toBe(0);
        expect(getBehindSeconds(10000, 7000)).toBe(3);
        expect(getBehindSeconds(10000, 12000)).toBe(-2);
    });
});

describe('isWaitingForJump', () => {
    it('waits until the player has left the old place', () => {
        expect(isWaitingForJump(33000, null)).toBe(false);
        expect(isWaitingForJump(33400, 33000)).toBe(true);
        expect(isWaitingForJump(181000, 33000)).toBe(false);
        expect(isWaitingForJump(5000, 33000)).toBe(false);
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

describe('getOwnPosition', () => {
    it('does not say 0:00 while a link is still starting', () => {
        expect(getOwnPosition({ positionMs: 67000 }, 0)).toBe(67000);
    });

    it('believes the player of a film', () => {
        expect(getOwnPosition({}, 5000)).toBe(5000);
        expect(getOwnPosition(undefined, 5000)).toBe(5000);
    });
});
