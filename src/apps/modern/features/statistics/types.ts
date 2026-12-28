export type Period = 'Week' | 'Month' | 'Year' | 'Ever';

export interface WatchedTitle {
    /** The film or series. */
    ItemId: string
    Title: string
    Minutes: number
    IsInLibrary: boolean
    /** Friends don't get to see it. */
    IsHidden: boolean
}

export interface PersonStatistics {
    UserId: string
    Name: string
    Minutes: number
    MinutesTogether: number
    /** Empty for oneself. */
    Titles: WatchedTitle[]
}

export interface WatchedTime {
    /** A day, or the first day of a month: "2026-12-28". */
    Date: string
    Minutes: number
}

export interface Statistics {
    CountingSince?: string | null
    IsByMonth: boolean
    Times: WatchedTime[]
    Titles: WatchedTitle[]
    /** This user and their friends, whoever watched most first. */
    People: PersonStatistics[]
}
