import type { BehindMode } from 'plugins/syncPlay/core/catchUp';

import type { CheckedLink } from './links/types';
import type { WatchPlan } from './plan/types';
import type { Reaction } from './reactions/types';

export type { BehindMode };

export interface WatchGroupMember {
    UserId: string
    Name: string
    Color: number
    IsJoined: boolean
    IsConnected: boolean
    /** The others stand still until this person is ready. */
    IsWaitedFor?: boolean
}

export interface WatchGroup {
    Id: string
    Name?: string | null
    BehindMode: BehindMode
    IsJoined: boolean
    /** Somebody asked a short time ago, and there is no answer yet. */
    IsNewInvitation?: boolean
    InvitedBy?: string | null
    Members: WatchGroupMember[]
    ItemId?: string | null
    ItemName?: string | null
    /** It is an address from the internet and not in the library. */
    IsLink?: boolean
    PositionTicks: number
    RunTimeTicks: number
    IsLive: boolean
    IsPaused: boolean
    /** How many titles the group votes about. */
    SuggestionCount?: number
    /** When it meets next. */
    Plan?: WatchPlan | null
    /** An invitation with a code still works, so somebody new can come at any time. */
    HasInvitation?: boolean
}

export interface WatchPerson {
    Id: string
    Name: string
    IsOnline: boolean
}

/** Something to watch, picked on its page. */
export interface WatchItem {
    id: string
    name: string
    serverId: string
    startPositionTicks: number
    /** An address instead of something from the library, which has no id yet. */
    link?: CheckedLink
}

export interface WatchMessage {
    Id: number
    UserId: string
    Name: string
    Text: string
    DateCreated: string
}

/** What the server says about a group while the app is open. Without details, the group itself changed. */
export interface WatchUpdate {
    GroupId: string
    Status?: WatchStatus | null
    Message?: WatchMessage | null
    Reaction?: Reaction | null
    /** What the group chose to watch after this. */
    NextTitle?: string | null
}

export type DelayReason = 'None' | 'Connection' | 'Server' | 'Device' | 'Ad' | 'Error' | 'Blocked' | 'Writing';

/** Where one device of a group is in the film, as told by the server. */
export interface WatchStatus {
    Key: string
    UserId: string
    DeviceName?: string | null
    PositionTicks: number
    When: string
    IsPlaying: boolean
    IsStalled: boolean
    Reason: DelayReason
}

/** A device in the film, ready to show. */
export interface Presence {
    key: string
    userId: string
    deviceName?: string | null
    isMe: boolean
    /** Negative when ahead. */
    behindSeconds: number
    /** Share of the film, from 0 to 1. */
    progress: number
    isStalled: boolean
    /** Nothing was heard from it for a while. */
    isSilent: boolean
    reason: DelayReason
}
