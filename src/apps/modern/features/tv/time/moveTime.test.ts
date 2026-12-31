import { describe, expect, it } from 'vitest';

import { moveTime } from './moveTime';

describe('moveTime', () => {
    it('goes on by a quarter of an hour', () => {
        expect(moveTime('20:00', 15)).toBe('20:15');
        expect(moveTime('20:00', -15)).toBe('19:45');
    });

    it('lands on the quarters', () => {
        expect(moveTime('20:07', 15)).toBe('20:15');
        expect(moveTime('20:07', -15)).toBe('20:00');
    });

    it('goes on past midnight', () => {
        expect(moveTime('23:45', 15)).toBe('00:00');
        expect(moveTime('23:50', 15)).toBe('00:00');
        expect(moveTime('00:00', -15)).toBe('23:45');
    });

    it('starts somewhere without a time', () => {
        expect(moveTime('', 15)).toBe('00:15');
    });
});
