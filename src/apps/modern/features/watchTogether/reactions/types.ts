/** What the server passes on, and what it looks like. In the order of the buttons. */
export const REACTIONS = {
    Laugh: '😂',
    Love: '❤️',
    Wow: '😮',
    Sad: '😢',
    Scared: '😱',
    Clap: '👏'
} as const;

export type ReactionKind = keyof typeof REACTIONS;

export const REACTION_KINDS = Object.keys(REACTIONS) as ReactionKind[];

/** A reaction as it comes from the server. */
export interface Reaction {
    UserId: string
    Reaction: ReactionKind
}

/** What somebody sent in the last seconds. */
export interface ShownReactions {
    userId: string
    /** The latest last. */
    sent: { id: number, kind: ReactionKind }[]
}
