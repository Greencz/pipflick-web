const RETRY_DELAY = 2000;

const sleep = (ms: number) => new Promise(resolve => {
    setTimeout(resolve, ms);
});

/**
 * Asks the server until it answers.
 * @param ask Asks once, and rejects without an answer.
 * @param isWanted Whether somebody still waits for it.
 * @returns Whether the server was away. Undefined when nobody waits any more.
 */
export async function waitForServer(ask: () => Promise<unknown>, isWanted: () => boolean, delay = RETRY_DELAY): Promise<boolean | undefined> {
    let wasAway = false;
    while (isWanted()) {
        try {
            await ask();
            return isWanted() ? wasAway : undefined;
        } catch {
            wasAway = true;
            await sleep(delay);
        }
    }
}
