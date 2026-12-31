import { isPacked } from 'tvShell/page';

/** Only good once PipFlick is really there: while it starts, it gives out its files already but nothing else. */
const PING = 'health';
/** A phone in a tunnel says nothing for a long time. */
const PATIENCE = 6000;
/** One request alone gets lost now and then, for example while the phone changes from Wi-Fi to mobile data. */
const SURE_AFTER = 1000;
const LOOK_AGAIN = 4000;

const listeners = new Set<() => void>();
let isLost = false;
let looking: Promise<boolean> | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

const sleep = (ms: number) => new Promise<void>(resolve => {
    setTimeout(resolve, ms);
});

/** Next to the page, or where the PipFlick is when the page lies in an app. */
const getPing = () => {
    const server = isPacked() && window.ApiClient?.serverAddress();
    return server ? `${server.replace(/\/$/, '')}/${PING}` : new URL(`../${PING}`, document.baseURI).href;
};

const ping = async () => {
    try {
        const answer = await Promise.race([
            fetch(getPing(), { cache: 'no-store' }),
            sleep(PATIENCE)
        ]);
        return !!answer?.ok;
    } catch {
        return false;
    }
};

const lookAgain = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        // Nobody looks, and the page asks as soon as somebody does
        if (document.visibilityState === 'hidden') lookAgain();
        else void checkConnection();
    }, LOOK_AGAIN);
};

const look = async () => {
    let isThere = await ping();
    if (!isThere && !isLost) {
        await sleep(SURE_AFTER);
        isThere = await ping();
    }
    const isNews = isLost === isThere;
    isLost = !isThere;
    if (isLost) lookAgain();
    else clearTimeout(timer);
    if (isNews) {
        for (const listener of [ ...listeners ]) listener();
    }
    return isThere;
};

/** Finds out whether PipFlick answers. For whoever just got no answer, so that everybody hears why. */
export const checkConnection = () => {
    looking ??= look().finally(() => {
        looking = undefined;
    });
    return looking;
};

export const isConnectionLost = () => isLost;

/** Tells when the connection goes and when it comes back. Returns how to stop. */
export const listenToConnection = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

/** Only the good news. */
export const onConnectionBack = (listener: () => void) => listenToConnection(() => {
    if (!isLost) listener();
});

/** The device knows some of it by itself. */
export const watchConnection = () => {
    const onOffline = () => {
        void checkConnection();
    };
    const onMaybeBack = () => {
        if (isLost && document.visibilityState !== 'hidden') void checkConnection();
    };
    if (!navigator.onLine) onOffline();
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onMaybeBack);
    document.addEventListener('visibilitychange', onMaybeBack);
    return () => {
        window.removeEventListener('offline', onOffline);
        window.removeEventListener('online', onMaybeBack);
        document.removeEventListener('visibilitychange', onMaybeBack);
    };
};
