import { isAxiosError } from 'axios';

import globalize from 'lib/globalize';
import { toLocaleDateString } from 'scripts/datetime';

import type { SocialUpdate } from '../social/types';
import { formatMinutes } from '../statistics/utils';

import type { AskOutcome, FoundMedia, Genre, MediaRequest, MediaTitle, RequestProblem, RequestState } from './types';

const GIGABYTE = 1e9;

/** Requests others wait for an answer to, and news about one's own. */
export const countNews = (requests?: MediaRequest[], userId?: string, isAdministrator?: boolean) => (
    requests?.filter(i => (i.IsNews && i.UserId === userId) || (isAdministrator && i.State === 'Waiting')).length ?? 0
);

/** "Downloading, 40 %" */
export const getStateText = (state: RequestState, progress?: number | null) => {
    switch (state) {
        case 'Waiting': return globalize.translate('RequestWaiting');
        case 'Declined': return globalize.translate('RequestDeclined');
        case 'Arrived': return globalize.translate('RequestArrived');
        case 'OnItsWay': return typeof progress === 'number' ? globalize.translate('RequestDownloading', progress) : globalize.translate('RequestLooking');
        default: return '';
    }
};

const formatDate = (date: string) => {
    const day = new Date(date);
    return toLocaleDateString(day, { day: 'numeric', month: 'long', year: day.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
};

/** Whether pressing the button joins somebody who asked already. */
export const isMeToo = ({ State, IsComing, AskedBy }: FoundMedia) => (State === 'None' || State === 'Declined') && (IsComing || AskedBy.length > 0);

/** Genres of series that the film database only names in English. */
const GENRES: Record<number, string> = { 10759: 'DiscoverGenreAdventure', 10762: 'DiscoverGenreChildren', 10765: 'DiscoverGenreFantasy', 10768: 'DiscoverGenreWar' };

export const getGenreName = ({ Id, Name }: Genre) => GENRES[Id] ? globalize.translate(GENRES[Id]) : Name;

/** What to say below the poster of something that was found. */
export const getFoundText = (media: FoundMedia) => {
    const { State, Progress, IsComing, AskedBy, SeasonsHere, SeasonCount, DateOut } = media;
    if (State !== 'None' && State !== 'Declined') return getStateText(State, Progress);
    if (AskedBy.length) return globalize.translate(IsComing ? 'RequestComingFor' : 'RequestAskedBy', AskedBy.join(', '));
    if (IsComing) return getStateText('OnItsWay', Progress);
    if (State === 'Declined') return getStateText(State);
    if (SeasonsHere > 0) return SeasonCount > 0 ? globalize.translate('RequestSeasonsHere', SeasonsHere, SeasonCount) : globalize.translate('RequestSomeHere');
    return DateOut ? globalize.translate('RequestComesOut', formatDate(DateOut)) : '';
};

/** A title on a list together with what is known about it from the requests. */
export const describeWish = (wish: MediaTitle, requests: MediaRequest[] | undefined, userId?: string): FoundMedia => {
    const same = requests?.filter(i => i.Kind === wish.Kind && i.ExternalId === wish.ExternalId) ?? [];
    const mine = same.find(i => i.UserId === userId);
    const coming = same.find(i => i.State === 'OnItsWay');
    return {
        ...wish,
        SeasonCount: 0,
        SeasonsHere: 0,
        State: mine?.State ?? 'None',
        IsComing: !!coming,
        AskedBy: same.filter(i => i.UserId !== userId && i.State !== 'Declined').map(i => i.UserName),
        Progress: coming?.Progress
    };
};

const getProblemText = (problem: RequestProblem) => problem === 'None' ? '' : globalize.translate(`RequestProblem${problem}`);

/** "Comes out 3 May", or what is known about the rest of a series */
const getDateText = ({ DateOut, EpisodesHere }: MediaRequest) => {
    if (!DateOut) return globalize.translate(EpisodesHere ? 'RequestNextNotOut' : 'RequestNotOut');
    return globalize.translate(EpisodesHere ? 'RequestNextOut' : 'RequestComesOut', formatDate(DateOut));
};

/** "Downloading, 40 %, about 12 min left" */
const getDownloadText = ({ Progress, MinutesLeft }: MediaRequest) => {
    if (typeof Progress !== 'number') return globalize.translate('RequestDownloadingStart');
    return MinutesLeft ? globalize.translate('RequestDownloadingLeft', Progress, formatMinutes(MinutesLeft)) : globalize.translate('RequestDownloading', Progress);
};

const getStepText = (request: MediaRequest) => {
    switch (request.Step) {
        case 'NotOutYet': return getDateText(request);
        case 'Downloading': return getDownloadText(request);
        case 'Searching':
        case 'Queued':
        case 'Importing': return globalize.translate(`Request${request.Step}`);
        default: return globalize.translate('RequestLooking');
    }
};

/** What is happening with a request right now, in plain words. */
export const getProgressText = (request: MediaRequest) => {
    const { State, Problem, WantsNewEpisodes } = request;
    if (State === 'Waiting' && Problem === 'NoSpace') return globalize.translate('RequestWaitsForSpace');
    if (State === 'Arrived' && WantsNewEpisodes) return globalize.translate('RequestArrivedMore');
    if (State !== 'OnItsWay') return getStateText(State);
    return getProblemText(Problem) || getStepText(request);
};

/** Whether asking Radarr or Sonarr again could help. */
export const canRetry = ({ State, Problem }: MediaRequest) => (
    Problem !== 'None' && (State === 'OnItsWay' || (State === 'Waiting' && Problem === 'NoSpace'))
);

/** [1, 2, 3, 5] is "1–3, 5" */
export const formatNumbers = (numbers: number[]) => {
    const ranges: [number, number][] = [];
    for (const number of [ ...numbers ].sort((a, b) => a - b)) {
        const last = ranges[ranges.length - 1];
        if (last && number === last[1] + 1) last[1] = number;
        else ranges.push([ number, number ]);
    }
    return ranges.map(([ from, to ]) => from === to ? `${from}` : `${from}–${to}`).join(', ');
};

/** "Season 2" or "Seasons 1–3, new episodes too" */
export const getSeasonsText = ({ Kind, Seasons, WantsNewEpisodes }: MediaRequest) => {
    if (Kind !== 'Series') return '';
    let text = globalize.translate('RequestAllSeasons');
    if (Seasons.length) text = globalize.translate(Seasons.length === 1 ? 'RequestOneSeason' : 'RequestSomeSeasons', formatNumbers(Seasons));
    return WantsNewEpisodes ? globalize.translate('RequestAndNew', text) : text;
};

/** Everybody who asked for the same gets one answer, so an administrator sees them together. */
export const groupRequests = (requests: MediaRequest[]) => {
    const groups = new Map<string, MediaRequest[]>();
    for (const request of requests) {
        const key = [ request.Kind, request.ExternalId, request.State, request.Seasons.join(), request.WantsNewEpisodes ].join('|');
        groups.set(key, [ ...(groups.get(key) ?? []), request ]);
    }
    return [ ...groups.values() ];
};

/** What to say after asking. */
export const getOutcomeText = (outcome: AskOutcome) => globalize.translate(`RequestOutcome${outcome}`);

/** What to tell somebody the moment it happens. */
export const getNoticeText = ({ AskedBy, Title, News, Reason, Problem, EpisodesHere, EpisodesWanted }: SocialUpdate) => {
    if (!Title) return null;
    switch (News) {
        case 'Asked': return globalize.translate('RequestAskedToast', AskedBy, Title);
        case 'Started': return globalize.translate('RequestStartedToast', AskedBy, Title);
        case 'DiskFull': return globalize.translate('RequestDiskFullToast', AskedBy, Title);
        case 'Approved': return globalize.translate('RequestApprovedToast', Title);
        case 'Declined': return Reason ? globalize.translate('RequestDeclinedReasonToast', Title, Reason) : globalize.translate('RequestDeclinedToast', Title);
        case 'PartlyHere': return globalize.translate('RequestPartlyHereToast', Title, EpisodesHere, EpisodesWanted);
        case 'Here': return globalize.translate('RequestArrivedToast', Title);
        case 'Stuck': return `${Title}: ${getProblemText(Problem ?? 'None')}`;
        default: return null;
    }
};

/** What Radarr or Sonarr had to say is only sent to administrators. */
export const getErrorText = (err: unknown) => {
    if (!isAxiosError(err)) return globalize.translate('RequestFailed');
    if (err.response?.status === 409) return globalize.translate('RequestFilesNotOurs');
    const reason: unknown = err.response?.status === 502 ? err.response.data : null;
    return typeof reason === 'string' && reason ? globalize.translate('RequestFailedReason', reason) : globalize.translate('RequestFailed');
};

/** "840 GB" or "1.2 TB". Disks are sold in these units, and the limit is in them too. */
export const formatSpace = (bytes: number) => {
    const isBig = bytes >= 1000 * GIGABYTE;
    const value = new Intl.NumberFormat(globalize.getCurrentLocale(), { maximumFractionDigits: isBig ? 1 : 0 }).format(bytes / GIGABYTE / (isBig ? 1000 : 1));
    return `${value} ${isBig ? 'TB' : 'GB'}`;
};
