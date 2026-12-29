import type { SubtitleLanguage } from './languages';

export type SubtitleSearchState = 'Done' | 'Searching' | 'NotConnected' | 'NotKnown' | 'NoLanguages' | 'UnknownLanguage' | 'Failed';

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
    IsMachineTranslated: boolean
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

export interface SubtitleLanguages {
    State: SubtitleSearchState
    Languages: SubtitleLanguage[]
}
