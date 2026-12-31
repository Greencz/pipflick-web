import { addMessages } from './api';
import type { WatchMessage } from './types';

/** `bottom` is what scrolling down shows, `side` stands next to the film. */
export type ChatPlace = 'closed' | 'bottom' | 'side';

const PLACE_KEY = 'watchTogetherChat';
const GLOW_KEY = 'watchTogetherGlow';

interface ChatState {
    place: ChatPlace
    /** How far the chat is scrolled in from the bottom while a finger or the wheel moves it, from 0 to 1. */
    pulled: number | null
    /** Whether the place to type gets the focus. */
    isWriting: boolean
    /** Lets the screen glow for a new message. */
    canGlow: boolean
    /** Changes with every message that should be noticed. */
    glow: number
    /** Messages that arrived while the chat was closed. */
    unread: number
    /** What came a moment ago, for a TV that shows it beside the picture. */
    fresh: WatchMessage[]
}

const getSavedPlace = (): ChatPlace => (sessionStorage.getItem(PLACE_KEY) === 'side' ? 'side' : 'closed');

let state: ChatState = {
    place: getSavedPlace(),
    pulled: null,
    isWriting: false,
    canGlow: localStorage.getItem(GLOW_KEY) !== 'false',
    glow: 0,
    unread: 0,
    fresh: []
};
const listeners = new Set<() => void>();

const setState = (changes: Partial<ChatState>) => {
    state = { ...state, ...changes };
    listeners.forEach(listener => {
        listener();
    });
};

/** What is written and not sent yet. */
const drafts = new Map<string, string>();

export const getDraft = (groupId: string) => drafts.get(groupId) ?? '';

export const keepDraft = (groupId: string, text: string) => {
    drafts.set(groupId, text);
};

export const getChat = () => state;

export const subscribeToChat = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

/** Opened with the keyboard, the next key is for the message. */
export const setChatPlace = (place: ChatPlace, isWriting = false) => {
    // The side window is a choice that should survive a refresh, scrolling down is not
    sessionStorage.setItem(PLACE_KEY, place);
    setState({ place, isWriting, pulled: null, unread: place === 'closed' ? state.unread : 0, fresh: [] });
};

export const pullChat = (pulled: number) => setState({ pulled: Math.min(Math.max(pulled, 0), 1) });

export const setCanGlow = (canGlow: boolean) => {
    localStorage.setItem(GLOW_KEY, `${canGlow}`);
    setState({ canGlow });
};

/** Long enough to read from the sofa. */
const FRESH_TIME = 9000;
const MOST_FRESH = 3;

/** Whose messages need no glow, because they were written here. */
let ownUserId: string | undefined;
export const setChatUser = (userId?: string) => {
    ownUserId = userId;
};

export const receiveMessage = (groupId: string, message: WatchMessage) => {
    addMessages(groupId, [ message ]);
    if (message.UserId === ownUserId || state.place !== 'closed') return;
    setState({
        unread: state.unread + 1,
        glow: state.canGlow ? state.glow + 1 : state.glow,
        fresh: [ ...state.fresh, message ].slice(-MOST_FRESH)
    });
    setTimeout(() => setState({ fresh: state.fresh.filter(i => i.Id !== message.Id) }), FRESH_TIME);
};
