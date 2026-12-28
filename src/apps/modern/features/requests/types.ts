export type MediaKind = 'Movie' | 'Series';
export type MediaSeasons = 'All' | 'First' | 'Latest';
export type RequestState = 'None' | 'Waiting' | 'Declined' | 'OnItsWay' | 'Arrived';

interface Media {
    Kind: MediaKind
    /** Its number at TMDB for a film, at TheTVDB for a series. */
    ExternalId: number
    Title: string
    Year?: number | null
    PosterUrl?: string | null
    State: RequestState
    /** How much of it is downloaded, from 0 to 100. */
    Progress?: number | null
}

/** A film or series that is not in the library. */
export interface FoundMedia extends Media {
    Overview?: string | null
    SeasonCount: number
}

export interface MediaSearch {
    Items: FoundMedia[]
    /** Whether the server has something to download with. */
    IsAvailable: boolean
    /** Whether one of the connected apps did not answer. */
    IsIncomplete: boolean
}

export interface MediaRequest extends Media {
    Id: string
    UserId: string
    UserName: string
    Seasons: MediaSeasons
    /** Its place in the library once it arrived. */
    ItemId?: string | null
    /** Something happened the one who asked has not looked at. */
    IsNews: boolean
}

export interface MediaRequests {
    IsAvailable: boolean
    Items: MediaRequest[]
}
