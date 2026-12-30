import { isAxiosError } from 'axios';

import globalize from 'lib/globalize';
import { toLocaleDateString } from 'scripts/datetime';

import { formatMinutes } from '../statistics/utils';

import { formatSize, getQualityName } from './quality';
import type { AskOutcome, FoundMedia, Genre, MediaRequest, MediaTitle, RequestProblem, RequestState } from './types';

const GIGABYTE = 1e9;

/** Requests others wait for an answer to, and news about one's own. */
export const countNews = (requests?: MediaRequest[], userId?: string, isAdministrator?: boolean) => (
    requests?.filter(i => (i.IsNews && i.UserId === userId) || (isAdministrator && i.State === 'Waiting')).length ?? 0
);

/** "Downloading, 40 %" */
export const getStateText = (state: RequestState, progress?: number | null, problem?: RequestProblem) => {
    switch (state) {
        case 'Waiting': return globalize.translate(problem === 'NoSpace' ? 'RequestWaitsForSpace' : 'RequestWaiting');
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

/** "7.8" */
export const formatRating = (rating: number) => new Intl.NumberFormat(globalize.getCurrentLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rating);

/** Genres of series that the film database only names in English. */
const GENRES: Record<number, string> = { 10759: 'DiscoverGenreAdventure', 10762: 'DiscoverGenreChildren', 10765: 'DiscoverGenreFantasy', 10768: 'DiscoverGenreWar' };

export const getGenreName = ({ Id, Name }: Genre) => GENRES[Id] ? globalize.translate(GENRES[Id]) : Name;

/** What is known about something that was found, apart from its date. What is not out yet cannot be on its way. */
const getStanding = ({ State, Progress, Problem, IsComing, AskedBy, SeasonsHere, SeasonCount }: FoundMedia, isOut: boolean) => {
    if (State === 'OnItsWay' && !isOut) return globalize.translate('RequestAskedByMe');
    if (State !== 'None' && State !== 'Declined') return getStateText(State, Progress, Problem);
    if (AskedBy.length) return globalize.translate(IsComing && isOut ? 'RequestComingFor' : 'RequestAskedBy', AskedBy.join(', '));
    if (IsComing && isOut) return getStateText('OnItsWay', Progress);
    if (State === 'Declined') return getStateText(State);
    if (SeasonsHere > 0) return SeasonCount > 0 ? globalize.translate('RequestSeasonsHere', SeasonsHere, SeasonCount) : globalize.translate('RequestSomeHere');
    return '';
};

/** What to say below the poster of something that was found. */
export const getFoundText = (media: FoundMedia) => {
    const date = media.DateOut && typeof media.Progress !== 'number' ? globalize.translate('RequestComesOut', formatDate(media.DateOut)) : '';
    return [ getStanding(media, !date), date ].filter(Boolean).join('. ');
};

export const isLive = ({ State }: MediaRequest) => State === 'Waiting' || State === 'OnItsWay';

/** Something that was found together with what is known about it right now. Lists of titles are only loaded now and then. */
export const withRequests = (media: FoundMedia, requests: MediaRequest[] | undefined, userId?: string): FoundMedia => {
    const same = requests?.filter(i => i.Kind === media.Kind && i.ExternalId === media.ExternalId) ?? [];
    if (!same.length) return media;
    const mine = same.find(i => i.UserId === userId);
    const coming = same.find(i => i.State === 'OnItsWay');
    const live = [ mine, coming, ...same ].find(i => i && isLive(i));
    return {
        ...media,
        State: mine?.State ?? media.State,
        IsComing: media.IsComing || !!coming,
        AskedBy: same.filter(i => i.UserId !== userId && i.State !== 'Declined').map(i => i.UserName),
        Progress: coming ? coming.Progress : media.Progress,
        Problem: mine?.Problem ?? media.Problem,
        DateOut: [ mine, coming ].find(i => i?.Step === 'NotOutYet')?.DateOut ?? media.DateOut,
        Request: live ?? mine
    };
};

/** A title on a list together with what is known about it from the requests. */
export const describeWish = (wish: MediaTitle, requests: MediaRequest[] | undefined, userId?: string): FoundMedia => (
    withRequests({ ...wish, SeasonCount: 0, SeasonsHere: 0, State: 'None', IsComing: false, AskedBy: [] }, requests, userId)
);

/** Whether the last download failed and there is nothing to go on with yet. */
export const isLookedForAgain = ({ Problem, Step }: MediaRequest) => Problem === 'DownloadFailed' && Step === 'Searching';

export const getProblemText = (request: MediaRequest) => {
    if (request.Problem === 'None') return '';
    return globalize.translate(isLookedForAgain(request) ? 'RequestFailedLooking' : `RequestProblem${request.Problem}`);
};

/** "Comes out 3 May", or what is known about the rest of a series */
const getDateText = ({ DateOut, EpisodesHere }: MediaRequest) => {
    if (!DateOut) return globalize.translate(EpisodesHere ? 'RequestNextNotOut' : 'RequestNotOut');
    return globalize.translate(EpisodesHere ? 'RequestNextOut' : 'RequestComesOut', formatDate(DateOut));
};

/** "Downloading, 40 %, about 12 min left" */
export const getDownloadText = ({ Progress, MinutesLeft }: MediaRequest) => {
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
    return getProblemText(request) || getStepText(request);
};

/** "1.5 of 2.3 GB · HD" */
export const getSizeText = ({ Size, SizeLeft, Quality }: MediaRequest) => [
    Size ? globalize.translate('RequestSizeOf', formatSize(Size - (SizeLeft ?? 0)), formatSize(Size)) : '',
    Quality ? getQualityName(Quality) : ''
].filter(Boolean).join(' · ');

/** "About 3 min left · 1.5 of 2.3 GB · HD", with only what is known */
export const getDownloadDetails = (request: MediaRequest) => [
    request.MinutesLeft ? globalize.translate('RequestTimeLeft', formatMinutes(request.MinutesLeft)) : '',
    getSizeText(request)
].filter(Boolean).join(' · ');

/** The few words that fit on a poster. */
export const getShortText = (request: MediaRequest) => {
    const { State, Step, Problem, MinutesLeft } = request;
    if (State === 'Waiting') return globalize.translate(Problem === 'NoSpace' ? 'RequestShortNoSpace' : 'RequestWaiting');
    if (Problem === 'Slow') return globalize.translate('RequestShortSlow');
    if (Problem === 'NothingFound' || isLookedForAgain(request)) return globalize.translate('RequestShortNothing');
    if (Problem !== 'None') return globalize.translate('RequestShortStuck');
    switch (Step) {
        case 'Downloading': return MinutesLeft ? globalize.translate('RequestTimeLeft', formatMinutes(MinutesLeft)) : globalize.translate('RequestDownloadingStart');
        case 'Queued': return globalize.translate('RequestShortQueued');
        case 'Importing': return globalize.translate('RequestShortImporting');
        default: return globalize.translate('RequestShortSearching');
    }
};

/** What to say about another copy when a download is too slow. */
export const getNextTryText = (nextTry?: string | null, now = Date.now()) => {
    if (!nextTry) return globalize.translate('RequestOnlyCopy');
    const minutes = Math.ceil((new Date(nextTry).getTime() - now) / 60000);
    return minutes > 0 ? globalize.translate('RequestNextTry', formatMinutes(minutes)) : globalize.translate('RequestTryingNow');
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

/**
 * Everybody who asked for the same gets one answer, so an administrator sees them together.
 * @param userId Whoever only looks after their own requests sees every title once, whichever seasons others chose.
 */
export const groupRequests = (requests: MediaRequest[], userId?: string) => {
    const groups = new Map<string, MediaRequest[]>();
    const getTitle = ({ Kind, ExternalId, State }: MediaRequest) => [ Kind, ExternalId, State ].join('|');
    const mine = new Set(requests.filter(i => !!userId && i.UserId === userId).map(getTitle));
    for (const request of requests) {
        const title = getTitle(request);
        const key = mine.has(title) ? title : [ title, request.Seasons.join(), request.WantsNewEpisodes ].join('|');
        groups.set(key, [ ...(groups.get(key) ?? []), request ]);
    }
    return [ ...groups.values() ];
};

/** Who else waits for it, and for which seasons when those are not the same. */
export const getOthersText = (request: MediaRequest, others: MediaRequest[], isMine: boolean) => {
    if (!others.length) return '';
    const seasons = getSeasonsText(request);
    if (others.some(i => getSeasonsText(i) !== seasons)) return others.map(i => `${i.UserName}: ${getSeasonsText(i)}`).join(', ');
    return globalize.translate(isMine ? 'RequestAlsoBy' : 'RequestBy', others.map(i => i.UserName).join(', '));
};

/** Who gets a season already. */
export const getSeasonFans = (season: number, others: MediaRequest[]) => (
    others.filter(i => isLive(i) && (!i.Seasons.length || i.Seasons.includes(season))).map(i => i.UserName)
);

/** What to say after asking. */
export const getOutcomeText = (outcome: AskOutcome, dateOut?: string | null) => (
    outcome === 'OnItsWay' && dateOut ? globalize.translate('RequestOutcomeComesOut', formatDate(dateOut)) : globalize.translate(`RequestOutcome${outcome}`)
);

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

/** How many episodes can be watched while the rest is on its way. */
export const getEpisodesText = ({ Kind, State, EpisodesHere, EpisodesWanted }: MediaRequest) => (
    Kind === 'Series' && State === 'OnItsWay' && EpisodesHere && EpisodesWanted ? globalize.translate('RequestEpisodesHere', EpisodesHere, EpisodesWanted) : ''
);
