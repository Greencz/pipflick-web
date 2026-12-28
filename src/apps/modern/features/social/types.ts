import type { MediaTitle, RequestNews, RequestProblem } from '../requests/types';

export type FriendState = 'None' | 'Friend' | 'YouAsked' | 'AskedYou';

export interface Person {
    Id: string
    Name: string
    State: FriendState
    /** Only friends show this. */
    IsOnline: boolean
}

export interface SavedListMember {
    UserId: string
    Name: string
    IsOwner: boolean
}

export interface SavedList {
    Id: string
    /** Without one it is called after the people in it. */
    Name?: string | null
    /** Whether this user decides about its name and people. */
    IsOwner: boolean
    Members: SavedListMember[]
    /** The latest first. */
    ItemIds: string[]
    /** What is not here yet, the latest first. It moves to the others once it turns up. */
    Wishes: MediaTitle[]
}

export interface SocialUpdate {
    Part: 'Friends' | 'Lists' | 'Requests'
    /** Somebody who just asked to be friends, or for a film or series. */
    AskedBy?: string | null
    /** The film or series this is about. */
    Title?: string | null
    /** What happened to it. */
    News?: RequestNews
    /** Why an administrator said no. */
    Reason?: string | null
    /** Why it does not get any further. */
    Problem?: RequestProblem
    EpisodesHere?: number | null
    EpisodesWanted?: number | null
}

/** What somebody is about to save: something in the library, or a title that is not here yet. */
export interface SaveableItem {
    id?: string
    wish?: MediaTitle
    name: string
}
