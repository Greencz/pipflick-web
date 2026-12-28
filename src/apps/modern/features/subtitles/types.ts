export type SubtitleSearchState = 'Done' | 'Searching' | 'NotConnected' | 'NotKnown' | 'NoLanguages' | 'Failed';

export interface FoundSubtitle {
    Id: string
    Language: string
    Name: string
    Provider: string
    Uploader?: string | null
    /** How well it matches the file, in percent. */
    Score: number
    IsForced: boolean
    IsHearingImpaired: boolean
}

export interface SubtitleSearch {
    State: SubtitleSearchState
    Results: FoundSubtitle[]
    Message?: string | null
}

export interface SubtitleDownload {
    State: 'Done' | 'Expired' | 'Failed' | 'NotVisible'
    Index?: number | null
    Message?: string | null
}
