import globalize from 'lib/globalize';

import { type AppCheck, type AppFolder, type AppHealth, type AppKind, type AppProblem, type ConnectedApp, type ConnectedApps, type LanguageProfile, SETUP_STEPS, type SetupStep } from './types';

// As text, because a number would be written as 7,878
export const PORTS: Record<AppKind, string> = { Radarr: '7878', Sonarr: '8989', Bazarr: '6767' };

export const isAppSet = (app?: ConnectedApp) => !!app?.Url && app.HasApiKey;

/** The app a screen is about. */
export const getStepApp = (step: SetupStep) => /^(Radarr|Sonarr|Bazarr)/.exec(step)?.[0] as AppKind | undefined;

/** The screens that make sense now. What is not connected has no folders to talk about. */
export const getSteps = (apps: ConnectedApps): SetupStep[] => {
    const canDownload = isAppSet(apps.Radarr) || isAppSet(apps.Sonarr);
    return SETUP_STEPS.filter(step => {
        if (step === 'Quality') return canDownload;
        if (step === 'Proof' || step === 'BazarrFolder') return canDownload && (step === 'Proof' || isAppSet(apps.Bazarr));
        const app = getStepApp(step);
        return !app || step === app || isAppSet(apps[app]);
    });
};

/** The screen before or after this one. */
export const getNeighbour = (step: SetupStep, apps: ConnectedApps, by: 1 | -1) => {
    const steps = getSteps(apps);
    return steps[steps.indexOf(step) + by] as SetupStep | undefined;
};

/** Where to go when a screen makes no sense, for example because its app was disconnected in the meantime. */
export const getPossibleStep = (step: string | null, apps: ConnectedApps): SetupStep => {
    // There used to be one for each app
    const known = step?.endsWith('Quality') ? 'Quality' : SETUP_STEPS.find(i => i === step);
    if (!known) return 'Start';
    if (getSteps(apps).includes(known)) return known;
    if (known === 'Quality') return 'Radarr';
    if (known === 'BazarrFolder' && isAppSet(apps.Bazarr)) return 'BazarrLanguage';
    return getStepApp(known) ?? 'Result';
};

const byId = <T extends { Id: number }>(all: T[] | null | undefined, id?: number | null) => all?.find(i => i.Id === id)?.Id;

/** Profiles that hold the language of whoever looks at this come first, then the first one. */
export const pickLanguages = (profiles: LanguageProfile[] | null | undefined, locale: string) => {
    const language = locale.split('-')[0].toLowerCase();
    return (profiles?.find(i => i.Languages.some(code => code.split('-')[0].toLowerCase() === language)) ?? profiles?.[0])?.Id;
};

const trimEnd = (path: string) => {
    let end = path.length;
    while (end > 0 && (path[end - 1] === '/' || path[end - 1] === '\\')) end--;
    return path.slice(0, end);
};

const isSameFolder = (one: string, other?: string | null) => !!other && trimEnd(one) === trimEnd(other);

/** What was chosen, as far as it still exists, and something sensible for the rest. */
export const pickChoices = (app: ConnectedApp, check: AppCheck, locale: string) => ({
    QualityProfileId: byId(check.QualityProfiles, app.QualityProfileId) ?? (check.QualityProfiles?.find(i => i.Name.includes('1080')) ?? check.QualityProfiles?.[0])?.Id,
    RootFolder: check.RootFolders?.find(i => isSameFolder(i, app.RootFolder)) ?? check.RootFolders?.[0],
    LanguageProfileId: byId(check.LanguageProfiles, app.LanguageProfileId) ?? pickLanguages(check.LanguageProfiles, locale)
});

/** What is wrong with an address or key, and what to do about it. */
export const getStateText = (kind: AppKind, { State, FoundApp }: Pick<AppCheck, 'State' | 'FoundApp'>) => {
    if (State === 'WrongApp' && FoundApp) return globalize.translate('ConnectedAppsStateOtherApp', kind, FoundApp, PORTS[kind]);
    return globalize.translate(`ConnectedAppsState${State}`, kind, PORTS[kind], kind.toLowerCase());
};

export const getProblemText = (kind: AppKind, problem: AppProblem) => globalize.translate(`ConnectedAppsProblem${problem}`, kind);

const FINE: AppFolder['Match'][] = [ 'Proven', 'Likely', 'Unproven' ];

/** Nothing speaks against it. */
export const isFolderFine = ({ Match }: AppFolder) => FINE.includes(Match);

const SIZE_STEP = 1000;

/** "245 MB" */
export const formatSize = (bytes: number) => {
    const units = [ 'B', 'kB', 'MB', 'GB', 'TB' ];
    let unit = 0;
    let size = bytes;
    while (size >= SIZE_STEP && unit < units.length - 1) {
        size /= SIZE_STEP;
        unit++;
    }
    return `${size.toLocaleString(globalize.getCurrentLocale(), { maximumFractionDigits: size < 10 && unit > 0 ? 1 : 0 })} ${units[unit]}`;
};

const getUnprovenText = ({ HasSameFreeSpace }: AppFolder) => {
    if (HasSameFreeSpace === true) return globalize.translate('ConnectedAppsFolderUnprovenSpace');
    return globalize.translate(HasSameFreeSpace === false ? 'ConnectedAppsFolderUnprovenOther' : 'ConnectedAppsFolderUnproven');
};

/** Whether both look at the same files, and how sure that is. */
export const getFolderText = (viewer: AppKind, folder: AppFolder) => {
    const { Source, Match, SharedCount, TotalCount, SharedFile, SharedFileBytes, OtherFolder } = folder;
    const what = globalize.translate(Source === 'Radarr' ? 'ConnectedAppsOfFilms' : 'ConnectedAppsOfSeries');
    if (Match === 'NotChecked') return globalize.translate('ConnectedAppsFolderNotChecked');
    if (viewer === 'Bazarr') {
        if (Match === 'Likely') return globalize.translate('ConnectedAppsBazarrFolderLikely', Source, SharedCount, TotalCount);
        return Match === 'Unproven' ? globalize.translate('ConnectedAppsBazarrFolderUnproven', Source) : globalize.translate('ConnectedAppsBazarrFolderNotSeen', Source);
    }
    switch (Match) {
        case 'Proven': return globalize.translate('ConnectedAppsFolderProven', SharedFile ?? '', formatSize(SharedFileBytes ?? 0));
        case 'Likely': return globalize.translate('ConnectedAppsFolderLikely', SharedCount, TotalCount);
        case 'Unproven': return getUnprovenText(folder);
        case 'NotInLibrary': return globalize.translate('ConnectedAppsFolderNotInLibrary', OtherFolder ?? '', what);
        case 'NoLibrary': return globalize.translate('ConnectedAppsFolderNoLibrary', what);
        default: return globalize.translate(`ConnectedAppsFolder${Match}`, Source);
    }
};

export type Standing = 'Off' | 'Broken' | 'Unfinished' | 'Works';

/** One word for all of it. */
export const getStanding = ({ Check, Folders }: AppHealth): Standing => {
    if (Check.State === 'NotSet') return 'Off';
    if (Check.State !== 'Connected') return 'Broken';
    return Check.Problems.length || Folders.some(i => !isFolderFine(i)) ? 'Unfinished' : 'Works';
};

/** Without these it cannot get anything, whatever else is right. */
const NEEDED: AppProblem[] = [ 'NoFolder', 'FolderNotOpen', 'NoQuality', 'NoIndexer', 'NoDownloader' ];

/** Whether a title can be asked for to see that everything works. */
export const canGetSomething = (health?: AppHealth) => (
    health?.Check.State === 'Connected' && !health.Check.Problems.some(i => NEEDED.includes(i))
);

/** Its titles have nowhere to go in PipFlick, so nothing it downloads would show up. */
export const hasNoLibrary = (health?: AppHealth) => !!health?.Folders.length && health.Folders.every(i => i.Match === 'NoLibrary');

/** The page of the app where its key is written, or nothing while there is no proper address. */
export const getKeyPage = (typed: string) => {
    const text = typed.trim();
    if (!text) return undefined;
    try {
        const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `http://${text}`);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
        return `${url.origin}${trimEnd(url.pathname.replace(/\/(settings|system|login)(\/.*)?$/i, ''))}/settings/general`;
    } catch {
        return undefined;
    }
};
