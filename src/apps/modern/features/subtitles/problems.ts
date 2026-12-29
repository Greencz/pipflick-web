import globalize from 'lib/globalize';

import type { LanguageJobProblem } from './languageJob';

type Problem = LanguageJobProblem;

/** What is wrong for whoever wants subtitles, and what only the owner of the server can do about it. */
const PROBLEMS: Record<Problem, { text: string, ownerHint?: string, canRetry?: boolean }> = {
    NotConnected: { text: 'SubtitlesNotConnected', ownerHint: 'SubtitlesConnectHint' },
    NotKnown: { text: 'SubtitlesNotKnown', ownerHint: 'SubtitlesNotKnownHint', canRetry: true },
    NoLanguages: { text: 'SubtitlesNoLanguages', ownerHint: 'SubtitlesNoLanguagesHint' },
    UnknownLanguage: { text: 'SubtitlesUnknownLanguage' },
    Failed: { text: 'SubtitlesSearchFailed', ownerHint: 'SubtitlesSearchFailedHint', canRetry: true },
    Expired: { text: 'SubtitlesExpired', canRetry: true },
    DownloadFailed: { text: 'SubtitlesDownloadFailedNow', canRetry: true },
    NotVisible: { text: 'SubtitlesNotVisible', ownerHint: 'SubtitlesNotVisibleHint' }
};

/** Says what is wrong in plain words, and who can help. */
export const describeProblem = (problem: string, isAdministrator?: boolean) => {
    const { text, ownerHint, canRetry = false } = PROBLEMS[problem as Problem] ?? PROBLEMS.Failed;
    const hint = isAdministrator || !ownerHint ? ownerHint : !canRetry && 'SubtitlesAskOwner';
    return { text: [ text, hint ].filter((i): i is string => !!i).map(i => globalize.translate(i)).join(' '), canRetry };
};
