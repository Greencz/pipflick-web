import type { WatchPick } from '../choose/types';

/** When a group meets. */
export interface WatchPlan {
    /** In UTC. Everybody sees it in the time of their own device. */
    StartsAt: string
    CreatedBy: string
    Pick?: WatchPick | null
    /** The group still has to choose. If not, a missing title is gone, or not for this user. */
    IsOpen: boolean
    Coming: string[]
    NotComing: string[]
}
