import type { MediaQuality, RequestProblem } from '../requests/types';

/** What can be switched on and off, in the order it is shown. */
export const NOTICE_KINDS = [ 'Group', 'Plan', 'Chat', 'Request', 'NewEpisode', 'Friend', 'List', 'AdminRequest', 'AdminDisk', 'AdminApps' ] as const;

export type NoticeKind = typeof NOTICE_KINDS[number];

export type NoticeEvent = 'Test' | 'GroupInvited' | 'GroupStarted' | 'GroupJoined' | 'ChoiceStarted' |
    'PlanMade' | 'PlanChanged' | 'PlanCancelled' | 'PlanSoon' | 'PlanAccepted' | 'PlanDeclined' |
    'ChatMessage' |
    'RequestApproved' | 'RequestDeclined' | 'RequestPartlyHere' | 'RequestHere' | 'RequestStuck' | 'RequestAsked' | 'RequestStarted' | 'RequestQualityChanged' |
    'DiskFull' | 'AppStopped' | 'FriendAsked' | 'FriendAccepted' | 'NewEpisodes' | 'ListAdded';

export interface NoticeDetails {
    /** The film, series or list this is about. */
    Title?: string | null
    /** Everybody who asked for it. */
    AskedBy?: string | null
    /** The name of the group or list, if it has one. */
    Place?: string | null
    /** What it opens. */
    TargetId?: string | null
    /** The series of an episode. */
    ParentId?: string | null
    /** Whose picture belongs to it, when what it opens has none. */
    PictureId?: string | null
    /** How many of the same kind are in it. */
    Count: number
    Season?: number | null
    Episode?: number | null
    EpisodesHere?: number | null
    EpisodesWanted?: number | null
    Reason?: string | null
    Problem?: RequestProblem | null
    Quality?: MediaQuality | null
    /** When a group meets, in UTC. */
    StartsAt?: string | null
    /** What somebody wrote. */
    Text?: string | null
}

export interface Notice {
    Id: number
    Kind: NoticeKind
    Event: NoticeEvent
    /** The person who did it. */
    Who?: string | null
    Details: NoticeDetails
    Date: string
    IsRead: boolean
    /** The same for everything that takes the place of each other. */
    Tag: string
}

export interface Notices {
    Items: Notice[]
    UnreadCount: number
    HasMore: boolean
}

export interface NoticeUpdate {
    UnreadCount: number
    Added?: Notice | null
}

export interface NoticeChoice {
    Kind: NoticeKind
    Bell: boolean
    Phone: boolean
}

export interface NoticeSettings {
    Choices: NoticeChoice[]
    HasQuietHours: boolean
    /** "23:00:00", in the time of each device */
    QuietFrom: string
    QuietTo: string
    /** Whether a group that starts now is worth waking somebody up. */
    GroupsMayDisturb: boolean
    /** Whether the words of a chat message are sent along. */
    ShowsChatText: boolean
}

export interface PushDevice {
    Id: string
    Name: string
    IsThis: boolean
    DateAdded: string
    DateLastSeen: string
}

export interface PushDevices {
    /** What browsers check the messages of this server with. */
    PublicKey: string
    Devices: PushDevice[]
}

/** What arrives on a device. Without a notification, the one with this tag is taken back. */
export interface PushPayload {
    Tag: string
    Notification?: Notice | null
    IsInBell?: boolean
}
