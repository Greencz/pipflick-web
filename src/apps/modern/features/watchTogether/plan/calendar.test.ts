import { describe, expect, it, vi } from 'vitest';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, ...args: string[]) => (key === 'PlanCalendarTitle' ? `${args[0]} with ${args[1]}` : key) } }));

import type { WatchGroup } from '../types';
import { getCalendarEvent, toCalendarFile } from './calendar';
import type { WatchPlan } from './types';

const group = { Id: 'abc', Name: 'Friday; club, us', Members: [] } as unknown as WatchGroup;
const plan: WatchPlan = { StartsAt: '2027-01-02T19:00:00.0000000Z', CreatedBy: '', IsOpen: true, Coming: [], NotComing: [] };
const now = new Date('2026-12-30T12:00:00Z');

describe('a plan in the calendar', () => {
    it('takes two hours while nobody knows the film', () => {
        const event = getCalendarEvent(group, plan);
        expect(event.title).toBe('PlanOpenTitle with Friday; club, us');
        expect(event.end.getTime() - event.start.getTime()).toBe(2 * 60 * 60 * 1000);
        expect(event.address).toMatch(/#\/together$/);
    });

    it('takes as long as the film', () => {
        const event = getCalendarEvent(group, { ...plan, Pick: { Name: 'Charade', RunTimeTicks: 113 * 60 * 10000000 } });
        expect(event.end.toISOString()).toBe('2027-01-02T20:53:00.000Z');
    });

    it('is a file every calendar can read', () => {
        const lines = toCalendarFile(getCalendarEvent(group, plan), now).split('\r\n');
        expect(lines).toContain('UID:abc@pipflick');
        expect(lines).toContain('DTSTAMP:20261230T120000Z');
        expect(lines).toContain('DTSTART:20270102T190000Z');
        expect(lines).toContain('DTEND:20270102T210000Z');
        expect(lines).toContain('SUMMARY:PlanOpenTitle with Friday\\; club\\, us');
        expect(lines.at(-1)).toBe('');
    });

    it('folds long lines without breaking a letter', () => {
        const title = 'Příliš žluťoučký kůň '.repeat(8).trim();
        const file = toCalendarFile({ ...getCalendarEvent(group, plan), title }, now);
        for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
        expect(file.replace(/\r\n /g, '')).toContain(`SUMMARY:${title}`);
    });
});
