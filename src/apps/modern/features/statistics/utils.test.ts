import { describe, expect, it, vi } from 'vitest';

import { formatMinutes, formatTime, hasLabel } from './utils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, ...params: unknown[]) => [ key, ...params ].join('|') } }));

describe('statistics', () => {
    it('writes times as people say them', () => {
        expect(formatMinutes(0)).toBe('StatisticsMinutes|0');
        expect(formatMinutes(59)).toBe('StatisticsMinutes|59');
        expect(formatMinutes(120)).toBe('StatisticsHours|2');
        expect(formatMinutes(200)).toBe('StatisticsHoursMinutes|3|20');
        expect(formatMinutes(659)).toBe('StatisticsHours|11');
    });

    it('keeps a day the same day everywhere', () => {
        expect(formatTime('2026-12-01', false, 'en-US')).toBe('12/1');
        expect(formatTime('2026-12-01', true, 'en-US')).toBe('Dec');
        expect(formatTime('2026-12-28', false, 'en-US', true)).toBe('Monday, December 28');
    });

    it('labels a few bars and always the last', () => {
        const labelled = (count: number) => Array.from({ length: count }, (_, i) => i).filter(i => hasLabel(i, count));
        expect(labelled(7)).toEqual([ 0, 1, 2, 3, 4, 5, 6 ]);
        expect(labelled(30)).toEqual([ 4, 9, 14, 19, 24, 29 ]);
        expect(labelled(1)).toEqual([ 0 ]);
    });
});
