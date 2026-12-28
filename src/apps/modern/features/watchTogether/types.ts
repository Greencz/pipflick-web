export type BehindMode = 'PauseEveryone' | 'CatchUp' | 'ShowOnly';

export interface WatchGroupMember {
    UserId: string
    Name: string
    Color: number
    IsJoined: boolean
    IsConnected: boolean
}

export interface WatchGroup {
    Id: string
    Name?: string | null
    BehindMode: BehindMode
    IsJoined: boolean
    InvitedBy?: string | null
    Members: WatchGroupMember[]
    ItemId?: string | null
    ItemName?: string | null
    PositionTicks: number
    RunTimeTicks: number
    IsLive: boolean
    IsPaused: boolean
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
}
