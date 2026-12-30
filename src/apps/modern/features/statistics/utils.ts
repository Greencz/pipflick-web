import globalize from 'lib/globalize';

/** "45 min", "3 h 20 min" or "31 h": the longer it is, the less the minutes matter. */
export const formatMinutes = (minutes: number) => {
    if (minutes < 60) return globalize.translate('StatisticsMinutes', minutes);
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours >= 10 || !rest) return globalize.translate('StatisticsHours', Math.round(minutes / 60));
    return globalize.translate('StatisticsHoursMinutes', hours, rest);
};

/** The server sends calendar days, which must not move with the time zone. */
export const formatTime = (date: string, isByMonth: boolean, locale?: string, isLong = false) => {
    const options: Intl.DateTimeFormatOptions = isByMonth ?
        { month: isLong ? 'long' : 'short', year: isLong ? 'numeric' : undefined } :
        { day: 'numeric', month: isLong ? 'long' : 'numeric', weekday: isLong ? 'long' : undefined };
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
};

/** Which bars get a label below, so that they don't run into each other. The last one always does. */
export const hasLabel = (index: number, count: number) => count <= 7 || (count - 1 - index) % Math.ceil(count / 5) === 0;
