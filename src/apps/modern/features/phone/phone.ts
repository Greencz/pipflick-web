/*
 * The Android app of PipFlick shows this page and lends it the phone. It listens at window.PipFlickPhone, and only to the
 * page of the server itself. See PhoneBridge.kt in pipflick-android.
 */

import type { SubtitleLook } from 'components/subtitleLook/subtitleLook';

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
    /** Whether the home screen takes the widget from a button. An older app does not say. */
    canAddWidget?: boolean
    /** Whether it knows how to open the calendar. An older app does not say. */
    canAddToCalendar?: boolean
    /** Whether it has windows of its own for a day and a time. An older app does not say. */
    canPick?: boolean
}

/** Whether a film is on this phone. */
export type DownloadState = 'none' | 'queued' | 'downloading' | 'downloaded' | 'failed';

interface PhoneQuestions {
    appState: { details: undefined, answer: AppState }
    /** Not allowed when somebody does not let the app install its own updates. */
    appUpdate: { details: undefined, answer: { isAllowed: boolean } }
    /** Android asks where it goes. */
    addWidget: { details: undefined, answer: null }
    /** Opens the calendar of the phone with a new event, which somebody still has to save. Times in milliseconds. */
    addToCalendar: { details: { title: string, start: number, end: number, text: string }, answer: null }
    /** A day like 2027-01-02 or a time like 20:00. Null when somebody closed the window. */
    pick: { details: { kind: 'date' | 'time', value: string, min?: string }, answer: { value: string | null } }
    appLock: { details: { isOn: boolean }, answer: { isOn: boolean } }
    downloadState: { details: { itemId: string }, answer: { state: DownloadState, percent?: number } }
    /**
     * Which of these are on the phone or on their way, and how many bytes are free. Also how many episodes come by
     * themselves after one was seen, which an older app does not say.
     */
    downloads: { details: { itemIds: string[] }, answer: { taken: string[], free: number, next?: number } }
    nextEpisodes: { details: { count: number }, answer: null }
    /** Plays what is on the phone, with the episodes after it. Not playing when it is not there. */
    playDownload: { details: { itemId: string }, answer: { isPlaying: boolean } }
    /** How a picture is shaped that goes on in a small window, zero without one. The screen stays on while it plays. */
    picture: { details: { width: number, height: number, isPlaying: boolean }, answer: null }
    /** Somebody wrote while the small window hides the chat. */
    chatMessage: { details: { groupId: string, who: string, text: string }, answer: null }
    /** For the player of the app, which shows the films that are on the phone. */
    subtitleLook: { details: { look: SubtitleLook }, answer: null }
    pushState: { details: undefined, answer: { isAvailable: boolean, isAllowed: boolean, endpoint: string | null } }
    pushAllow: { details: undefined, answer: { isAllowed: boolean } }
    pushOn: { details: { key: string }, answer: { endpoint: string, publicKey: string, secret: string } }
    pushOff: { details: undefined, answer: null }
    pushTexts: { details: { texts: Record<string, string> }, answer: null }
    pushKeep: { details: { tags: string[] }, answer: null }
    pushSettings: { details: undefined, answer: null }
}

/** Small when somebody left the app, and closed when they did not want the small one either. */
export type WindowMode = 'small' | 'full' | 'closed';

type Question = keyof PhoneQuestions;

const TIMEOUT = 40000;
/** Somebody may think about these for a while. */
const ASKS_SOMEBODY: Question[] = [ 'pushAllow', 'appLock', 'appUpdate', 'pick' ];

const waiting = new Map<number, { resolve: (answer: unknown) => void, reject: (error: Error) => void }>();
let lastId = 0;
let onWindow: ((mode: WindowMode) => void) | undefined;

type AppWindow = { PipFlickPhone?: PhoneChannel, PipFlickTv?: PhoneChannel };

const getChannel = () => (window as AppWindow).PipFlickPhone ?? (window as AppWindow).PipFlickTv;

/** Whether this page is shown by PipFlick's own app on a phone. */
export const isInApp = () => !!(window as AppWindow).PipFlickPhone;

/** Whether this page is shown by the same app on a TV. It only answers what is about the app itself. */
export const isInTvApp = () => !!(window as AppWindow).PipFlickTv;

const onAnswer = ({ data }: { data: string }) => {
    const { id, answer, error, window: mode } = JSON.parse(data) as PhoneAnswer & { window?: WindowMode };
    if (mode) {
        onWindow?.(mode);
        return;
    }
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

/** The app says by itself when its window gets small. Returns how to stop listening. */
export const listenToWindow = (listener: (mode: WindowMode) => void) => {
    onWindow = listener;
    return () => {
        onWindow = undefined;
    };
};
