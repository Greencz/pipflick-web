import { REACTIONS, type Reaction, type ReactionKind, type ShownReactions } from './types';

/** How long somebody's reactions stay after the last one. */
export const SHOW_MS = 4000;
/** How many of one person are shown next to each other. */
const MAX_OF_ONE = 3;
/** The server refuses more than this. */
export const MAX_SENT = 5;
export const SENT_PERIOD_MS = 4000;

const SHOWN_KEY = 'watchTogetherReactions';

interface ReactionState {
    /** Whether this person wants to see them. */
    isOn: boolean
    shown: ShownReactions[]
    /** Too many were sent, so the buttons wait for a moment. */
    isResting: boolean
}

let state: ReactionState = { isOn: localStorage.getItem(SHOWN_KEY) !== 'false', shown: [], isResting: false };
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let lastId = 0;
let sentAt: number[] = [];
let restTimer: ReturnType<typeof setTimeout> | undefined;

const setState = (changes: Partial<ReactionState>) => {
    state = { ...state, ...changes };
    listeners.forEach(listener => {
        listener();
    });
};

export const getReactions = () => state;

export const subscribeToReactions = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

const forget = (userId: string) => {
    timers.delete(userId);
    setState({ shown: state.shown.filter(i => i.userId !== userId) });
};

export const clearReactions = () => {
    timers.forEach(timer => {
        clearTimeout(timer);
    });
    timers.clear();
    setState({ shown: [] });
};

export const setReactionsOn = (isOn: boolean) => {
    localStorage.setItem(SHOWN_KEY, `${isOn}`);
    if (!isOn) clearReactions();
    setState({ isOn });
};

/** Everybody has one place, so that many reactions do not take more room. */
export const receiveReaction = ({ UserId: userId, Reaction: kind }: Reaction) => {
    // A newer server may know more of them
    if (!state.isOn || !(kind in REACTIONS)) return;
    const sent = { id: ++lastId, kind };
    const isKnown = state.shown.some(i => i.userId === userId);
    setState({
        shown: isKnown ?
            state.shown.map(i => i.userId === userId ? { ...i, sent: [ ...i.sent, sent ].slice(-MAX_OF_ONE) } : i) :
            [ ...state.shown, { userId, sent: [ sent ] } ]
    });
    clearTimeout(timers.get(userId));
    timers.set(userId, setTimeout(() => forget(userId), SHOW_MS));
};

const rest = (ms: number) => {
    clearTimeout(restTimer);
    restTimer = setTimeout(() => setState({ isResting: false }), ms);
    setState({ isResting: true });
};

/** Sends one, unless there were too many. Returns whether it went out. */
export const sendReaction = async (kind: ReactionKind, send: (kind: ReactionKind) => Promise<unknown>) => {
    const now = Date.now();
    sentAt = sentAt.filter(time => now - time < SENT_PERIOD_MS);
    if (state.isResting || sentAt.length >= MAX_SENT) return false;

    sentAt.push(now);
    if (sentAt.length >= MAX_SENT) rest(sentAt[0] + SENT_PERIOD_MS - now);
    try {
        await send(kind);
        return true;
    } catch (err) {
        // The same person sends from another device too
        if ((err as { response?: { status?: number } }).response?.status !== 429) throw err;
        rest(SENT_PERIOD_MS);
        return false;
    }
};
