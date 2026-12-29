import type { WatchGroup } from '../types';

/** One that still works. Only the browser that made it knows its code. */
export interface WatchInvitation {
    Id: string
    CreatedBy: string
    CreatedByName: string
    DateExpires: string
}

export interface NewInvitation {
    Id: string
    Code: string
    DateExpires: string
}

/** What somebody sees who opened an invitation. */
export interface InvitationPreview {
    InvitedBy: string
    Group: WatchGroup
    /** Whether this account may see what the group is watching. */
    CanWatch: boolean
    DateExpires: string
}

/** Why an invitation can't be opened. The server doesn't say which of the reasons it is that it is not valid. */
export type InvitationProblem = 'NotValid' | 'TooManyTries' | 'NotAllowed' | 'NoAccess' | 'NoAnswer';
