const DAY = 24 * 60;

/** "20:00" some minutes later or earlier. Lands on the quarters of an hour, and goes on past midnight. */
export const moveTime = (time: string, minutes: number) => {
    const [ hours = 0, rest = 0 ] = time.split(':').map(i => Number(i) || 0);
    const now = (hours * 60) + rest;
    const steps = minutes > 0 ? Math.floor(now / minutes) : Math.ceil(now / -minutes);
    const next = ((steps * Math.abs(minutes)) + minutes + DAY) % DAY;
    return `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`;
};
