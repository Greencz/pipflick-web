import { describe, expect, it } from 'vitest';

import { getActiveCues } from './activeCues';

const cue = (start: number, end: number, Text = `${start}`) => ({ StartPositionTicks: start, EndPositionTicks: end, Text });

describe('getActiveCues', () => {
    it('shows every line that overlaps', () => {
        const { active, nextChange } = getActiveCues([ cue(10, 30), cue(20, 40), cue(50, 60) ], 25);
        expect(active.map(i => i.Text)).toEqual([ '10', '20' ]);
        expect(nextChange).toBe(30);
    });

    it('does not show two lines that only touch', () => {
        expect(getActiveCues([ cue(10, 20), cue(20, 30) ], 20).active.map(i => i.Text)).toEqual([ '20' ]);
    });

    it('knows when the next line starts', () => {
        expect(getActiveCues([ cue(10, 20), cue(50, 60) ], 30)).toEqual({ active: [], nextChange: 50 });
        expect(getActiveCues([], 30).nextChange).toBe(Infinity);
    });
});
