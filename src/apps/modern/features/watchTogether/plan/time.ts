import globalize from 'lib/globalize';

const MINUTE = 60 * 1000;
/** The reminder comes then, and from then on one press starts it. The server uses the same time. */
const SOON = 15 * MINUTE;
/** The server forgets a plan nobody started after this. */
const OVER = 3 * 60 * MINUTE;

const pad = (value: number) => String(value).padStart(2, '0');

/** "2027-01-02" and "20:00" for the fields of a form, in the time of this device. */
export const toFields = (date: Date) => ({
    day: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`
});

/** The moment they stand for. An hour that is left out when the clocks change becomes the one after it. */
export const fromFields = (day: string, time: string) => {
    const date = new Date(`${day}T${time}`);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

/** The day some days from now. Not all of them have 24 hours. */
export const addDays = (from: Date, days: number) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + days, from.getHours(), from.getMinutes());

/** Tonight at eight, or tomorrow when that is nearly over. */
export const getUsualTime = (now: Date) => {
    const tonight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20);
    return tonight.getTime() - now.getTime() < SOON ? addDays(tonight, 1) : tonight;
};

export const formatClock = (date: Date) => date.toLocaleTimeString(globalize.getCurrentDateTimeLocale(), { hour: 'numeric', minute: '2-digit' });

/** "today at 20:00", "tomorrow at 20:00", "Saturday, 2 January at 20:00" */
export const describeTime = (startsAt: string | Date, now = new Date()) => {
    const date = new Date(startsAt);
    const { day } = toFields(date);
    if (day === toFields(now).day) return globalize.translate('PlanToday', formatClock(date));
    if (day === toFields(addDays(now, 1)).day) return globalize.translate('PlanTomorrow', formatClock(date));
    const words = date.toLocaleDateString(globalize.getCurrentDateTimeLocale(), {
        weekday: 'long', day: 'numeric', month: 'long', year: date.getFullYear() === now.getFullYear() || date.getTime() - now.getTime() < 60 * 24 * 60 * MINUTE ? undefined : 'numeric'
    });
    return globalize.translate('PlanOnDay', words, formatClock(date));
};

/** Whether it is time to begin. */
export const isTime = (startsAt: string, now = Date.now()) => {
    const start = new Date(startsAt).getTime();
    return now >= start - SOON && now < start + OVER;
};
