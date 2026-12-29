export type MediaKind = 'Movie' | 'Series';
export type RequestState = 'None' | 'Waiting' | 'Declined' | 'OnItsWay' | 'Arrived';
export type RequestStep = 'None' | 'NotOutYet' | 'Searching' | 'Queued' | 'Downloading' | 'Importing';
export type RequestProblem = 'None' | 'NothingFound' | 'NoSpace' | 'DownloadFailed' | 'ImportFailed' | 'Stalled' | 'Paused' | 'DownloaderNotAnswering' | 'NotAnswering' | 'Removed' | 'NotInLibrary' | 'Slow';
/** Like a DVD, 720, 1080 and 2160 lines. */
export type MediaQuality = 'Sd' | 'Hd' | 'FullHd' | 'Uhd';
export type AskOutcome = 'AlreadyHere' | 'WaitsForAnswer' | 'WaitsForSpace' | 'OnItsWay';

/** What is needed to ask for a film or series. */
export interface MediaTitle {
    Kind: MediaKind
    /** Its number at TMDB for a film, at TheTVDB for a series. */
    ExternalId: number
    Title: string
    Year?: number | null
    Overview?: string | null
    PosterUrl?: string | null
    /** For what is not out yet. */
    DateOut?: string | null
    /** How long it is, or one episode of it. */
    Minutes?: number | null
}

/** What helps to decide whether to watch something. */
export interface MediaAbout {
    Genres: string[]
    /** From 0 to 10. Unknown when too few people said what they think. */
    Rating?: number | null
    /** How long the film or an episode is. */
    Minutes?: number | null
    /** The language it was made in. */
    OriginalLanguage?: string | null
    /** Of a film, or who created a series. */
    Directors: string[]
    Actors: string[]
    /** At YouTube. */
    TrailerId?: string | null
}

/** A film or series that is not in the library, or a series of which something is missing. */
export interface FoundMedia extends MediaTitle {
    SeasonCount: number
    SeasonsHere: number
    /** The series in the library, when there is something of it. */
    ItemId?: string | null
    /** What became of it, when this user asked for it. */
    State: RequestState
    /** On its way, no matter who asked for it. */
    IsComing: boolean
    /** Friends who asked for it. */
    AskedBy: string[]
    /** How much of it is downloaded, from 0 to 100. */
    Progress?: number | null
    /** Why it waits, when this user asked for it and it does not wait for an answer. */
    Problem?: RequestProblem
    /** From 0 to 10. */
    Rating?: number | null
    /** What is known about it right now, from whoever asked for it. */
    Request?: MediaRequest
}

export type DiscoverList = 'Popular' | 'New' | 'ComingSoon';

export interface Genre {
    Id: number
    Name: string
}

export interface DiscoverPage {
    Items: FoundMedia[]
    HasMore: boolean
    Genres: Genre[]
    /** Whether the film database answered. */
    IsAnswering: boolean
}

export interface MediaSearch {
    Items: FoundMedia[]
    /** Whether the server has something to download with. */
    IsAvailable: boolean
    /** Whether one of the connected apps did not answer. */
    IsIncomplete: boolean
}

export interface Season {
    Number: number
    /** Unknown for series nobody has the details of. */
    EpisodeCount?: number | null
    EpisodesHere: number
    DateOut?: string | null
    State: RequestState
    /** Why it waits, when it does not wait for an answer. */
    Problem?: RequestProblem
}

export interface SeriesSeasons extends Omit<MediaTitle, 'Kind'> {
    /** No new episodes are to be expected. */
    IsEnded: boolean
    WantsNewEpisodes: boolean
    ItemId?: string | null
    Seasons: Season[]
}

export interface MediaRequest extends MediaTitle {
    Id: string
    UserId: string
    UserName: string
    /** Nothing in here means all of them. */
    Seasons: number[]
    WantsNewEpisodes: boolean
    State: RequestState
    Step: RequestStep
    /** How much of it is downloaded, from 0 to 100. */
    Progress?: number | null
    MinutesLeft?: number | null
    Problem: RequestProblem
    /** What Radarr or Sonarr itself says. Only administrators get this. */
    ProblemDetail?: string | null
    /** When it, or the next part of it, comes out. */
    DateOut?: string | null
    /** In bytes, of what is being downloaded. */
    Size?: number | null
    SizeLeft?: number | null
    Quality?: MediaQuality | null
    /** It is here already, and a better one is on its way. */
    IsReplacement?: boolean
    /** When a download that is too slow makes room for another one. */
    DateNextTry?: string | null
    /** What there is when nothing was found in the wanted quality. */
    OtherQuality?: MediaQuality | null
    OtherSize?: number | null
    SubtitleLanguages?: string[]
    EpisodesHere?: number | null
    EpisodesWanted?: number | null
    DeclineReason?: string | null
    /** Its place in the library, once something of it is there. */
    ItemId?: string | null
    /** Something happened the one who asked has not looked at. */
    IsNews: boolean
    /** Friends don't see it. */
    IsHidden: boolean
    /** Whether cancelling could also delete what already came. Only for administrators. */
    CanDeleteFiles: boolean
}

export interface MediaRequests {
    IsAvailable: boolean
    /** Films, series or both. */
    Kinds: MediaKind[]
    /** Whether an administrator has to say yes before anything is downloaded. */
    NeedsApproval: boolean
    Items: MediaRequest[]
}

export interface Disk {
    App: 'Radarr' | 'Sonarr'
    Folder?: string | null
    FreeBytes?: number | null
    /** What is being downloaded still needs this much. */
    ComingBytes: number
    IsAnswering: boolean
    IsNearlyFull: boolean
}

export interface RequestSettings {
    NeedsApproval: boolean
    KeepFreeGigabytes: number
    Disks: Disk[]
    /** What people can choose from. */
    Qualities: MediaQuality[]
    UsualQuality: MediaQuality
    /** Of every quality there is. Empty when nobody knows. */
    Sizes: QualitySize[]
}

export interface QualitySize {
    Quality: MediaQuality
    MegabytesPerMinute: number
}

export interface QualityOffer {
    Qualities: QualitySize[]
    Usual: MediaQuality
    /** How quickly earlier downloads came. Unknown until there was one. */
    MegabytesPerSecond?: number | null
    /** The quality of what is here, or of what is on its way. */
    Current?: MediaQuality | null
    CanChange: boolean
}
