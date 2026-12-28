import { describe, expect, it, vi } from 'vitest';

import type { MediaRequest } from './types';
import { canRetry, countNews, formatNumbers, formatSpace, getErrorText, getNoticeText, getProgressText, getSeasonsText, getStateText, groupRequests } from './utils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, ...params: unknown[]) => [ key, ...params ].join('|'), getCurrentLocale: () => 'en-us' } }));
vi.mock('scripts/datetime', () => ({ toLocaleDateString: (date: Date) => date.toISOString().slice(0, 10) }));
vi.mock('../statistics/utils', () => ({ formatMinutes: (minutes: number) => `${minutes}m` }));

const request = (UserId: string, State: MediaRequest['State'], IsNews = false) => ({ UserId, State, IsNews }) as MediaRequest;

describe('requests', () => {
    it('counts what somebody should look at', () => {
        const all = [ request('anna', 'Waiting'), request('anna', 'Arrived', true), request('ben', 'Declined', true) ];
        expect(countNews(all, 'anna')).toBe(1);
        expect(countNews(all, 'owner', true)).toBe(1);
        expect(countNews(undefined, 'anna')).toBe(0);
    });

    it('says how far something is', () => {
        expect(getStateText('OnItsWay', 0)).toBe('RequestDownloading|0');
        expect(getStateText('OnItsWay', null)).toBe('RequestLooking');
        expect(getStateText('None')).toBe('');
    });

    it('only speaks up when there is something to say', () => {
        expect(getNoticeText({ Part: 'Requests' })).toBeNull();
        expect(getNoticeText({ Part: 'Requests', AskedBy: 'anna', Title: 'Metropolis', News: 'Asked' })).toBe('RequestAskedToast|anna|Metropolis');
        expect(getNoticeText({ Part: 'Requests', Title: 'Metropolis', News: 'Here' })).toBe('RequestArrivedToast|Metropolis');
        expect(getNoticeText({ Part: 'Requests', Title: 'Metropolis', News: 'Declined', Reason: 'Too big' })).toBe('RequestDeclinedReasonToast|Metropolis|Too big');
        expect(getNoticeText({ Part: 'Requests', Title: 'Metropolis', News: 'Stuck', Problem: 'NothingFound' })).toBe('Metropolis: RequestProblemNothingFound');
        expect(getNoticeText({ Part: 'Requests', Title: 'Severance', News: 'PartlyHere', EpisodesHere: 6, EpisodesWanted: 10 })).toBe('RequestPartlyHereToast|Severance|6|10');
    });

    it('says what happens in plain words', () => {
        const on = (more: Partial<MediaRequest>) => ({ State: 'OnItsWay', Step: 'None', Problem: 'None', ...more }) as MediaRequest;
        expect(getProgressText(on({ Step: 'Downloading', Progress: 40, MinutesLeft: 12 }))).toBe('RequestDownloadingLeft|40|12m');
        expect(getProgressText(on({ Step: 'Downloading', Progress: 40 }))).toBe('RequestDownloading|40');
        expect(getProgressText(on({ Step: 'Searching', Problem: 'NothingFound' }))).toBe('RequestProblemNothingFound');
        expect(getProgressText(on({ Step: 'NotOutYet', DateOut: '2031-05-01T00:00:00Z' }))).toBe('RequestComesOut|2031-05-01');
        expect(getProgressText(on({ Step: 'NotOutYet', DateOut: '2031-05-01T00:00:00Z', EpisodesHere: 3 }))).toBe('RequestNextOut|2031-05-01');
        expect(getProgressText(on({ State: 'Waiting', Problem: 'NoSpace' }))).toBe('RequestWaitsForSpace');
        expect(getProgressText(on({ State: 'Arrived', WantsNewEpisodes: true }))).toBe('RequestArrivedMore');
        expect(canRetry(on({ Problem: 'DownloadFailed' }))).toBe(true);
        expect(canRetry(on({}))).toBe(false);
        expect(canRetry(on({ State: 'Declined', Problem: 'NothingFound' }))).toBe(false);
    });

    it('names the seasons', () => {
        const show = (Seasons: number[], WantsNewEpisodes = false) => ({ Kind: 'Series', Seasons, WantsNewEpisodes }) as MediaRequest;
        expect(formatNumbers([ 5, 1, 3, 2 ])).toBe('1–3, 5');
        expect(getSeasonsText(show([ 2 ]))).toBe('RequestOneSeason|2');
        expect(getSeasonsText(show([ 1, 2 ], true))).toBe('RequestAndNew|RequestSomeSeasons|1–2');
        expect(getSeasonsText(show([]))).toBe('RequestAllSeasons');
        expect(getSeasonsText({ Kind: 'Movie', Seasons: [] as number[] } as MediaRequest)).toBe('');
    });

    it('puts the same wishes of several people together', () => {
        const ask = (UserName: string, Seasons: number[]) => ({ Kind: 'Series', ExternalId: 1, State: 'OnItsWay', UserName, Seasons, WantsNewEpisodes: false }) as MediaRequest;
        const groups = groupRequests([ ask('anna', [ 1 ]), ask('ben', [ 2 ]), ask('cyril', [ 1 ]) ]);
        expect(groups.map(i => i.map(j => j.UserName).join())).toEqual([ 'anna,cyril', 'ben' ]);
    });

    it('says how much room there is', () => {
        expect(formatSpace(840e9)).toBe('840 GB');
        expect(formatSpace(1.24e12)).toBe('1.2 TB');
    });

    it('passes on why the app refused', () => {
        const error = (status: number, data: unknown) => Object.assign(new Error('x'), { isAxiosError: true, response: { status, data } });
        expect(getErrorText(error(502, 'Radarr has no folder set up'))).toBe('RequestFailedReason|Radarr has no folder set up');
        expect(getErrorText(error(502, ''))).toBe('RequestFailed');
        expect(getErrorText(new Error('x'))).toBe('RequestFailed');
    });
});
