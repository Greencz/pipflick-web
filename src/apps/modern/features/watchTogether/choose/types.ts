import type { WatchLink } from '../links/types';

/** Something from the library or an address. */
export interface WatchPick {
    ItemId?: string | null
    Name: string
    Link?: WatchLink | null
    RunTimeTicks?: number | null
}

/** What somebody would like to watch. The server leaves out what this user may not see. */
export interface WatchSuggestion {
    Id: string
    Pick: WatchPick
    SuggestedBy: string
    VotedBy: string[]
    /** Not when somebody in the group may not watch it. */
    CanWin: boolean
    /** Nothing else has more votes. With several of them it is a tie. */
    IsLeading: boolean
    IsWinner: boolean
}

/** What a user picked from the ideas or the library. */
export type NewPick = { itemId: string } | { link: import('../links/types').CheckedLink };
