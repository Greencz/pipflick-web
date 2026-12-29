import { beforeEach, describe, expect, it } from 'vitest';

import { type FilmLook, SlowLine } from './slowLine';

describe('SlowLine', () => {
    let line: SlowLine;
    beforeEach(() => {
        line = new SlowLine();
    });

    /** Looks once a second and says when it wanted something smaller. */
    const watch = (seconds: number, film: (second: number) => Partial<FilmLook>, from = 0) => {
        const tries: number[] = [];
        for (let second = from; second < from + seconds; second++) {
            if (line.look({ time: second, ahead: 40, left: 3000, isOn: true, ...film(second) }, second * 1000) === 'smaller') tries.push(second);
        }
        return tries;
    };

    it('leaves a film alone that has enough ahead', () => {
        expect(watch(300, second => ({ ahead: 40 - (second % 6) }))).toEqual([]);
    });

    it('acts before the film stands still', () => {
        const [ first ] = watch(60, second => ({ ahead: Math.max(0, 30 - second / 2) }));
        expect(first).toBeGreaterThan(5);
        expect(first).toBeLessThan(20);
    });

    it('acts when it stands still', () => {
        expect(watch(10, () => ({ time: 100, ahead: 0 }))).toEqual([ 5 ]);
    });

    it('is not fooled by the pieces that still come in', () => {
        expect(watch(40, second => ({ ahead: 11 - (second / 4) + (second % 4 === 3 ? 1 : 0) }))).toHaveLength(1);
    });

    it('leaves a film alone that comes in just fast enough', () => {
        expect(watch(300, second => ({ ahead: 8 - (second % 6) }))).toEqual([]);
    });

    it('also when there is hardly anything ahead', () => {
        expect(watch(300, second => ({ ahead: 3 - (second % 3) }))).toEqual([]);
    });

    it('leaves the beginning alone, while more and more is loaded', () => {
        expect(watch(20, second => ({ ahead: second * 0.6 }))).toEqual([]);
    });

    it('tries again only after a minute', () => {
        expect(watch(130, () => ({ time: 100, ahead: 0 }))).toEqual([ 5, 65, 125 ]);
    });

    it('waits for nobody who paused', () => {
        expect(watch(60, () => ({ time: 100, ahead: 0, isOn: false }))).toEqual([]);
    });

    it('does nothing right before the end', () => {
        expect(watch(20, second => ({ ahead: 10 - second / 2, left: 19 - second }))).toEqual([]);
    });

    it('starts over after a jump', () => {
        expect(watch(30, second => ({ time: second * 10, ahead: 1 }))).toEqual([]);
    });

    it('looks for something sharper after a while, and less and less often', () => {
        const at: number[] = [];
        line.noteSmaller(0);
        for (let second = 1; second < 1000; second++) {
            if (line.look({ time: second, ahead: 40, left: 3000, isOn: true }, second * 1000) === 'sharper') at.push(second);
        }
        expect(at).toEqual([ 60, 180, 420, 900 ]);
    });

    it('never does while there is little ahead, or nothing was made smaller', () => {
        expect(line.look({ time: 1, ahead: 40, left: 3000, isOn: true }, 1e9)).toBeUndefined();
        line.noteSmaller(0);
        expect(line.look({ time: 2, ahead: 5, left: 3000, isOn: true }, 1e9)).toBeUndefined();
    });
});
