export const APP_KINDS = [ 'Radarr', 'Sonarr', 'Bazarr' ] as const;
export type AppKind = typeof APP_KINDS[number];

/** The screens of the guided setup, in their order. The server remembers where somebody left it. */
export const SETUP_STEPS = [
    'Start',
    'Radarr', 'RadarrFolder',
    'Sonarr', 'SonarrFolder',
    'Quality',
    'Bazarr', 'BazarrFolder', 'BazarrLanguage',
    'Result', 'Proof'
] as const;
export type SetupStep = typeof SETUP_STEPS[number];

export interface ConnectedApp {
    Url: string
    /** Only for sending a new one, the server never hands out the saved key. */
    ApiKey?: string
    HasApiKey: boolean
    QualityProfileId?: number | null
    RootFolder?: string | null
    LanguageProfileId?: number | null
}

export type ConnectedApps = Record<AppKind, ConnectedApp> & { SetupStep: SetupStep | 'Done' };

/** Which subtitles come by themselves with everything new. */
export interface SubtitleSetup {
    Languages: string[]
    /** Whether there is any website to get them from. */
    HasSources: boolean
    IsMachineTranslated: boolean
}

export type AppState = 'Connected' | 'NotSet' | 'Unreachable' | 'WrongKey' | 'WrongApp' | 'Error' | 'NoAddress' | 'UnknownName'
    | 'OwnContainer' | 'TooSlow' | 'NoHttps' | 'BadCertificate' | 'SentElsewhere' | 'TooOld' | 'KeyNeeded';

export type AppProblem = 'NoFolder' | 'FolderNotOpen' | 'ChosenFolderGone' | 'NoQuality' | 'ChosenQualityGone' | 'NoIndexer' | 'IndexersNotAnswering'
    | 'NoDownloader' | 'DownloaderNotAnswering' | 'DownloadsNotVisible' | 'NoLanguages' | 'ChosenLanguagesGone' | 'NoSubtitleSources'
    | 'BazarrWithoutRadarr' | 'BazarrWithoutSonarr';

export interface LanguageProfile {
    Id: number
    Name: string
    /** Codes like "cs", the most wanted first. */
    Languages: string[]
}

export interface AppCheck {
    State: AppState
    Version?: string | null
    QualityProfiles?: { Id: number, Name: string }[] | null
    RootFolders?: string[] | null
    LanguageProfiles?: LanguageProfile[] | null
    /** Where it answers, when that is not quite the address that was typed. */
    BetterUrl?: string | null
    /** A well-known app that answers instead. */
    FoundApp?: string | null
    Problems: AppProblem[]
}

export type FolderMatch = 'NotChecked' | 'Proven' | 'Likely' | 'Unproven' | 'NotInLibrary' | 'Different' | 'NotSeen' | 'NoLibrary';

/** One folder as Radarr or Sonarr sees it, and as PipFlick or Bazarr sees it. */
export interface AppFolder {
    Source: 'Radarr' | 'Sonarr'
    Folder: string
    Match: FolderMatch
    OtherFolder?: string | null
    Library?: string | null
    SharedCount: number
    TotalCount: number
    /** A file both see with the same size. */
    SharedFile?: string | null
    SharedFileBytes?: number | null
    HasSameFreeSpace?: boolean | null
    LibraryFolders: string[]
}

export interface AppHealth {
    Kind: AppKind
    Check: AppCheck
    Folders: AppFolder[]
}
