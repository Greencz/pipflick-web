import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('lib/globalize', () => ({ default: { getCurrentDateTimeLocale: () => 'en-GB', translate: (key: string, ...args: string[]) => [ key, ...args ].join('|') } }));

import type { WatchGroup } from '../types';
import { addDays, describeTime, fromFields, getUsualTime, isTime, toFields } from './time';
import { getStarting } from './usePlanTime';

describe('times of a plan', () => {
    const zone = process.env.TZ;
    beforeAll(() => {
        process.env.TZ = 'Europe/Prague';
    });
    afterEach(() => {
        process.env.TZ = 'Europe/Prague';
    });
    afterAll(() => {
        if (zone === undefined) delete process.env.TZ;
        else process.env.TZ = zone;
    });

    it('is the same moment in every zone', () => {
        const moment = fromFields('2027-01-02', '20:00')!;
        expect(moment.toISOString()).toBe('2027-01-02T19:00:00.000Z');
        process.env.TZ = 'America/New_York';
        expect(toFields(moment)).toEqual({ day: '2027-01-02', time: '14:00' });
        process.env.TZ = 'Asia/Tokyo';
        expect(toFields(moment)).toEqual({ day: '2027-01-03', time: '04:00' });
    });

    it('keeps the time of the clock over a change of it', () => {
        // In Prague the clocks go forward in the night to 28 March 2027
        const before = fromFields('2027-03-27', '20:00')!;
        const after = addDays(before, 1);
        expect(toFields(after)).toEqual({ day: '2027-03-28', time: '20:00' });
        expect(after.getTime() - before.getTime()).toBe(23 * 60 * 60 * 1000);
        expect(toFields(fromFields('2027-03-28', '02:30')!).time).toBe('03:30');
        expect(describeTime(after, before)).toBe('PlanTomorrow|20:00');
    });

    it('says days in words', () => {
        const now = new Date('2026-12-29T12:00:00');
        expect(describeTime(new Date('2026-12-29T20:00:00'), now)).toBe('PlanToday|20:00');
        expect(describeTime(new Date('2026-12-30T00:15:00'), now)).toMatch(/^PlanTomorrow\|0?0:15$/);
        expect(describeTime(new Date('2027-01-02T20:00:00'), now)).toMatch(/^PlanOnDay\|Saturday,? 2 January\|20:00$/);
        expect(describeTime(new Date('2027-08-02T20:00:00'), now)).toContain('2027');
    });

    it('refuses half a date', () => {
        expect(fromFields('', '20:00')).toBeUndefined();
        expect(fromFields('2027-01-02', '')).toBeUndefined();
    });

    it('offers tonight as long as there is a tonight', () => {
        expect(toFields(getUsualTime(new Date('2026-12-29T19:00:00')))).toEqual({ day: '2026-12-29', time: '20:00' });
        expect(toFields(getUsualTime(new Date('2026-12-29T19:50:00')))).toEqual({ day: '2026-12-30', time: '20:00' });
        expect(toFields(getUsualTime(new Date('2026-12-31T23:00:00')))).toEqual({ day: '2027-01-01', time: '20:00' });
    });

    it('begins a quarter of an hour before and is over after three hours', () => {
        const start = new Date('2027-01-02T19:00:00Z').getTime();
        const at = (minutes: number) => isTime('2027-01-02T19:00:00Z', start + minutes * 60 * 1000);
        expect([ at(-16), at(-15), at(0), at(179), at(180) ]).toEqual([ false, true, true, true, false ]);
    });

    it('asks nobody to start who said no, or whose friends watch already', () => {
        const now = new Date('2027-01-02T19:00:00Z').getTime();
        const plan = { StartsAt: '2027-01-02T19:00:00Z', CreatedBy: 'ben', IsOpen: true, Coming: [ 'ben' ], NotComing: [ 'carl' ] };
        const member = (id: string) => ({ UserId: id, Name: id, Color: 0, IsJoined: true, IsConnected: id === 'ben' });
        const group = { Id: 'g', IsJoined: true, IsLive: false, Members: [ member('anna'), member('ben'), member('carl') ], Plan: plan } as unknown as WatchGroup;
        expect(getStarting([ group ], 'anna', now)).toHaveLength(1);
        expect(getStarting([ group ], 'carl', now)).toHaveLength(0);
        expect(getStarting([ { ...group, IsLive: true } ], 'anna', now)).toHaveLength(0);
    });
});
