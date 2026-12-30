import { askPhone, isInApp } from 'apps/modern/features/phone/phone';
import globalize from 'lib/globalize';

import type { WatchGroup } from '../types';
import { getGroupName } from '../utils';
import { getPlanTitle } from './describePlan';
import type { WatchPlan } from './types';

const TICKS_PER_MS = 10000;
/** As long as most films, while nobody knows which one it will be. */
const USUAL_LENGTH = 2 * 60 * 60 * 1000;
/** A longer line of a calendar file goes on in the next one. That many bytes at most. */
const LINE = 74;

export interface CalendarEvent {
    /** The same for every plan of a group, so a change replaces what is in the calendar. */
    id: string
    title: string
    start: Date
    end: Date
    /** Where PipFlick opens the window for watching together. */
    address: string
}

export const getCalendarEvent = (group: WatchGroup, plan: WatchPlan, userId?: string): CalendarEvent => {
    const start = new Date(plan.StartsAt);
    const length = (plan.Pick?.RunTimeTicks ?? 0) / TICKS_PER_MS || USUAL_LENGTH;
    return {
        id: group.Id,
        title: globalize.translate('PlanCalendarTitle', getPlanTitle(plan), getGroupName(group, userId)),
        start,
        end: new Date(start.getTime() + length),
        address: `${window.location.href.split('#')[0]}#/together`
    };
};

const toStamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, '');
const toText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Cuts between letters, never inside of one that takes several bytes. */
const fold = (line: string) => {
    const encoder = new TextEncoder();
    let length = 0;
    let folded = '';
    for (const letter of line) {
        const size = encoder.encode(letter).length;
        if (length + size > LINE) {
            folded += '\r\n ';
            length = 1;
        }
        folded += letter;
        length += size;
    }
    return folded;
};

/** What every calendar can read. */
export const toCalendarFile = ({ id, title, start, end, address }: CalendarEvent, now = new Date()) => [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PipFlick//PipFlick//EN',
    'BEGIN:VEVENT',
    `UID:${id}@pipflick`,
    `DTSTAMP:${toStamp(now)}`,
    // A later file about the same plan counts
    `SEQUENCE:${Math.floor(now.getTime() / 60000)}`,
    `DTSTART:${toStamp(start)}`,
    `DTEND:${toStamp(end)}`,
    `SUMMARY:${toText(title)}`,
    `DESCRIPTION:${toText(address)}`,
    `URL:${address}`,
    'END:VEVENT',
    'END:VCALENDAR',
    ''
].map(fold).join('\r\n');

/** The phone opens its calendar with everything filled in. Elsewhere it is a file that the calendar opens. */
export const addToCalendar = async (event: CalendarEvent) => {
    if (isInApp()) {
        await askPhone('addToCalendar', { title: event.title, start: event.start.getTime(), end: event.end.getTime(), text: event.address });
        return;
    }
    const url = URL.createObjectURL(new Blob([ toCalendarFile(event) ], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pipflick.ics';
    link.click();
    // Some browsers read it a moment later
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
};
