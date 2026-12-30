/** So many are seen without scrolling on a phone. */
const SHORT = 6;
/** Hiding one or two more would only cost a tap. */
const NEARLY_SHORT = SHORT + 2;

/**
 * The first languages of a film, filled up with some to get when it has only a few.
 * `more` is how many there are when all are shown, or 0 when they are.
 */
export function getShortList<T>(here: T[], others: T[], isAll: boolean) {
    // Whoever has many to choose from types the ones that are missing
    if (here.length > NEARLY_SHORT) return isAll ? { here, others: [], more: 0 } : { here: here.slice(0, SHORT), others: [], more: here.length };
    const room = Math.max(SHORT - here.length, 0);
    return isAll || others.length <= room ? { here, others, more: 0 } : { here, others: others.slice(0, room), more: here.length + others.length };
}
