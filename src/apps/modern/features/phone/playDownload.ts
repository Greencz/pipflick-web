import { askPhone, isInApp } from './phone';

interface Wanted {
    ids?: string[]
    items?: { Id?: string | null }[]
    startIndex?: number
}

/** Without a connection a film may still be on the phone. Says whether it plays from there. */
export const playDownload = async ({ ids, items, startIndex = 0 }: Wanted) => {
    const itemId = ids?.[startIndex] ?? items?.[startIndex]?.Id;
    if (!itemId || !isInApp()) return false;
    try {
        return (await askPhone('playDownload', { itemId })).isPlaying;
    } catch (err) {
        console.debug('[Phone] this app cannot play it from the phone', err);
        return false;
    }
};
