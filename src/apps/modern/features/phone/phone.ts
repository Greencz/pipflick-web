/*
 * The Android app of PipFlick shows this page and lends it the phone. It listens at window.PipFlickPhone, and only to the
 * page of the server itself. See PhoneBridge.kt in pipflick-android.
 */

interface PhoneChannel {
    postMessage: (message: string) => void
    onmessage: ((event: { data: string }) => void) | null
}

interface PhoneAnswer {
    id: number
    answer?: unknown
    error?: string
}

/** What the app says about itself. */
export interface AppState {
    version: string
    /** A newer one that the server has, with what is new in it. */
    update: { version: string, news: string | null } | null
    /** Loads or installs it right now, or could not. */
    step: 'idle' | 'loading' | 'installing' | 'failed'
    percent: number
    /** Asks for a finger or a PIN before it opens. Only possible where the phone has one. */
    lock: { isPossible: boolean, isOn: boolean }
}

interface PhoneQuestions {
    appState: { details: undefined, answer: AppState }
    /** Not allowed when somebody does not let the app install its own updates. */
    appUpdate: { details: undefined, answer: { isAllowed: boolean } }
    appLock: { details: { isOn: boolean }, answer: { isOn: boolean } }
    pushState: { details: undefined, answer: { isAvailable: boolean, isAllowed: boolean, endpoint: string | null } }
    pushAllow: { details: undefined, answer: { isAllowed: boolean } }
    pushOn: { details: { key: string }, answer: { endpoint: string, publicKey: string, secret: string } }
    pushOff: { details: undefined, answer: null }
    pushTexts: { details: { texts: Record<string, string> }, answer: null }
    pushKeep: { details: { tags: string[] }, answer: null }
    pushSettings: { details: undefined, answer: null }
}

type Question = keyof PhoneQuestions;

const TIMEOUT = 40000;
/** Somebody may think about these for a while. */
const ASKS_SOMEBODY: Question[] = [ 'pushAllow', 'appLock', 'appUpdate' ];

const waiting = new Map<number, { resolve: (answer: unknown) => void, reject: (error: Error) => void }>();
let lastId = 0;

const getChannel = () => (window as { PipFlickPhone?: PhoneChannel }).PipFlickPhone;

/** Whether this page is shown by PipFlick's own app. */
export const isInApp = () => !!getChannel();

const onAnswer = ({ data }: { data: string }) => {
    const { id, answer, error } = JSON.parse(data) as PhoneAnswer;
    const asked = waiting.get(id);
    waiting.delete(id);
    if (error === undefined) asked?.resolve(answer);
    else asked?.reject(new Error(error));
};

/** Asks the phone. Fails when it cannot do it, and when an older app does not know the question. */
export const askPhone = <Q extends Question>(ask: Q, details?: PhoneQuestions[Q]['details']) => new Promise<PhoneQuestions[Q]['answer']>((resolve, reject) => {
    const channel = getChannel();
    if (!channel) {
        reject(new Error('This is not the app'));
        return;
    }
    lastId += 1;
    const id = lastId;
    channel.onmessage = onAnswer;
    waiting.set(id, { resolve: resolve as (answer: unknown) => void, reject });
    if (!ASKS_SOMEBODY.includes(ask)) {
        setTimeout(() => {
            if (waiting.delete(id)) reject(new Error(`The phone did not answer ${ask}`));
        }, TIMEOUT);
    }
    channel.postMessage(JSON.stringify({ id, ask, ...details }));
});
