import type { Api } from '@jellyfin/sdk/lib/api';

import toast from 'components/toast/toast';
import globalize from 'lib/globalize';

import { downloadSubtitles, searchSubtitles } from './api';
import { getLanguageName, sortResults } from './languages';
import { turnOnSubtitles } from './turnOnSubtitles';
import type { SubtitleDownload, SubtitleSearchState } from './types';

export type LanguageJobStep = 'Searching' | 'Downloading' | 'On' | 'Ready' | 'Nothing' | 'Problem';

export type LanguageJobProblem = Exclude<SubtitleSearchState, 'Done' | 'Searching'> | 'Expired' | 'DownloadFailed' | 'NotVisible';

/** Getting subtitles in one language, from the search until they are on. */
export interface LanguageJob {
    sourceId: string
    tag: string
    step: LanguageJobStep
    problem?: LanguageJobProblem
    isMachineTranslated?: boolean
}

/** A website may have lost a file, the next one is usually fine. */
const MAX_TRIES = 3;

/**
 * It goes on when the panel is closed, because people watch in the meantime. So it lives here and not in the panel.
 */
let job: LanguageJob | undefined;
let run = 0;
let viewers = 0;
const listeners = new Set<() => void>();

const set = (value: LanguageJob | undefined) => {
    job = value;
    for (const listener of listeners) listener();
};

export const getLanguageJob = () => job;

export const isLanguageJobRunning = (value: LanguageJob | undefined) => value?.step === 'Searching' || value?.step === 'Downloading';

export const subscribeToLanguageJob = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

/** While somebody looks at the job, it doesn't also need a message on the page. */
export const watchLanguageJob = () => {
    viewers++;
    return () => {
        viewers--;
    };
};

export const forgetLanguageJob = () => {
    run++;
    set(undefined);
};

/** Shows that subtitles somebody picked themselves have arrived. */
export const showPickedSubtitles = (value: LanguageJob) => {
    run++;
    set(value);
};

/** The language as it stands in a sentence. */
export const getSpokenName = (tag: string) => getLanguageName(tag, globalize.getCurrentLocale() || 'en');

const JOB_TEXTS: Record<LanguageJobStep, string> = {
    Searching: 'SubtitlesLookingFor',
    Downloading: 'SubtitlesGetting',
    On: 'SubtitlesLanguageOn',
    Ready: 'SubtitlesLanguageIsReady',
    Nothing: 'SubtitlesLanguageNothing',
    Problem: 'SubtitlesLanguageProblem'
};

export const getJobText = ({ step, tag }: LanguageJob) => globalize.translate(JOB_TEXTS[step], getSpokenName(tag));

const toProblem = ({ State }: SubtitleDownload): LanguageJobProblem => (
    State === 'Expired' || State === 'NotVisible' ? State : 'DownloadFailed'
);

const getSubtitles = async (api: Api, sourceId: string, tag: string, isFresh: boolean, isCurrent: () => boolean): Promise<Partial<LanguageJob> | undefined> => {
    const search = await searchSubtitles(api, sourceId, isFresh, isCurrent, tag);
    if (!isCurrent()) return;
    if (search.State !== 'Done') return { step: 'Problem', problem: search.State as LanguageJobProblem };
    if (!search.Results.length) return { step: 'Nothing' };

    set({ sourceId, tag, step: 'Downloading' });
    let problem: LanguageJobProblem = 'DownloadFailed';
    for (const { Id, IsMachineTranslated } of sortResults(search.Results).slice(0, MAX_TRIES)) {
        const download = await downloadSubtitles(api, sourceId, Id);
        if (!isCurrent()) return;
        if (download.State === 'Done' && download.Index != null) {
            return { step: await turnOnSubtitles(sourceId, download.Index), isMachineTranslated: IsMachineTranslated };
        }
        problem = toProblem(download);
        // Another file would not do better
        if (problem !== 'DownloadFailed') break;
    }
    return { step: 'Problem', problem };
};

/** Looks for subtitles in a language, takes the best ones and turns them on. */
export const startLanguageJob = async (api: Api, sourceId: string, tag: string, isFresh = false) => {
    const current = ++run;
    const isCurrent = () => current === run;
    set({ sourceId, tag, step: 'Searching' });

    const end = await getSubtitles(api, sourceId, tag, isFresh, isCurrent).catch((err: unknown): Partial<LanguageJob> => {
        console.error('[languageJob] could not get subtitles', err);
        return { step: 'Problem', problem: job?.step === 'Downloading' ? 'DownloadFailed' : 'Failed' };
    });
    if (!end || !isCurrent()) return;

    const done: LanguageJob = { sourceId, tag, step: 'Problem', ...end };
    set(done);
    if (!viewers) toast(getJobText(done));
};
