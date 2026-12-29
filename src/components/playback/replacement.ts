const RETRY_DELAY = 2000;
/** The library needs a few seconds for a new file, on a slow disk a little more. */
const MAX_TRIES = 45;

export interface Replacement {
    /** Null while the library still looks for the new file. */
    ItemId: string | null
}

const sleep = (ms: number) => new Promise(resolve => {
    setTimeout(resolve, ms);
});

/**
 * Finds out where a film went when a better file took its place.
 * @param ask Asks the server once, and rejects when it knows nothing about a replacement.
 * @param isWanted Whether somebody still waits for it.
 * @param onWait Called once when it takes longer.
 * @returns The new id, or nothing when the film was not replaced.
 */
export async function findReplacement(ask: () => Promise<Replacement>, isWanted: () => boolean, onWait?: () => void, delay = RETRY_DELAY): Promise<string | undefined> {
    for (let i = 0; i < MAX_TRIES && isWanted(); i++) {
        try {
            const { ItemId } = await ask();
            if (ItemId) return isWanted() ? ItemId : undefined;
        } catch {
            return undefined;
        }
        if (!i) onWait?.();
        await sleep(delay);
    }
}
