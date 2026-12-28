import { describe, expect, it, vi } from 'vitest';

import type { FoundMedia, MediaRequest } from './types';
import { canRetry, countNews, describeWish, formatNumbers, formatSpace, getErrorText, getFoundText, getGenreName, getOutcomeText, getProgressText, getSeasonsText, getStateText, groupRequests, isMeToo } from './utils';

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
        expect(getStateText('Waiting')).toBe('RequestWaiting');
        expect(getStateText('Waiting', null, 'NoSpace')).toBe('RequestWaitsForSpace');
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

    it('says who else waits for something', () => {
        const found = (more: Partial<FoundMedia>) => ({ Kind: 'Movie', State: 'None', IsComing: false, AskedBy: [] as string[], SeasonCount: 0, SeasonsHere: 0, ...more }) as FoundMedia;
        expect(getFoundText(found({ IsComing: true, AskedBy: [ 'anna', 'ben' ] }))).toBe('RequestComingFor|anna, ben');
        expect(getFoundText(found({ AskedBy: [ 'anna' ] }))).toBe('RequestAskedBy|anna');
        expect(getFoundText(found({ IsComing: true, Progress: 30 }))).toBe('RequestDownloading|30');
        expect(getFoundText(found({ State: 'Waiting', AskedBy: [ 'anna' ] }))).toBe('RequestWaiting');
        expect(getFoundText(found({ State: 'Waiting', Problem: 'NoSpace' }))).toBe('RequestWaitsForSpace');
        expect(getFoundText(found({ SeasonsHere: 2 }))).toBe('RequestSomeHere');
        expect(getFoundText(found({ DateOut: '2031-05-01T00:00:00Z' }))).toBe('RequestComesOut|2031-05-01');
        expect([ found({}), found({ IsComing: true }), found({ IsComing: true, State: 'OnItsWay' }) ].map(isMeToo)).toEqual([ false, true, false ]);

        const wish = { Kind: 'Movie' as const, ExternalId: 19, Title: 'Metropolis' };
        const ask = (UserId: string, State: MediaRequest['State'], ExternalId = 19) => ({ Kind: 'Movie', ExternalId, UserId, UserName: UserId, State, Progress: 12 }) as MediaRequest;
        expect(describeWish(wish, [ ask('ben', 'OnItsWay'), ask('anna', 'Waiting', 2) ], 'anna')).toMatchObject({ State: 'None', IsComing: true, AskedBy: [ 'ben' ], Progress: 12 });
        expect(describeWish(wish, undefined, 'anna')).toMatchObject({ State: 'None', IsComing: false, AskedBy: [] });
    });

    it('keeps the date of a film that is not out yet', () => {
        const film = { Kind: 'Movie', State: 'None', IsComing: false, AskedBy: [] as string[], SeasonCount: 0, SeasonsHere: 0, DateOut: '2031-05-01T00:00:00Z' } as FoundMedia;
        const date = 'RequestComesOut|2031-05-01';
        expect(getFoundText({ ...film, State: 'OnItsWay', IsComing: true })).toBe(`RequestAskedByMe. ${date}`);
        expect(getFoundText({ ...film, State: 'Waiting' })).toBe(`RequestWaiting. ${date}`);
        expect(getFoundText({ ...film, IsComing: true, AskedBy: [ 'anna' ] })).toBe(`RequestAskedBy|anna. ${date}`);
        expect(getFoundText({ ...film, IsComing: true })).toBe(date);
        // It got here early
        expect(getFoundText({ ...film, State: 'OnItsWay', IsComing: true, Progress: 5 })).toBe('RequestDownloading|5');
        expect(getOutcomeText('OnItsWay', film.DateOut)).toBe('RequestOutcomeComesOut|2031-05-01');
        expect(getOutcomeText('OnItsWay', null)).toBe('RequestOutcomeOnItsWay');
        expect(getOutcomeText('WaitsForSpace', film.DateOut)).toBe('RequestOutcomeWaitsForSpace');

        const wish = { Kind: 'Movie' as const, ExternalId: 19, Title: 'Soon' };
        const mine = { Kind: 'Movie', ExternalId: 19, UserId: 'anna', State: 'OnItsWay', Step: 'NotOutYet', Problem: 'None', DateOut: film.DateOut } as MediaRequest;
        expect(describeWish(wish, [ mine ], 'anna').DateOut).toBe(film.DateOut);
    });

    it('names the genres that only have an English name', () => {
        expect([ { Id: 10762, Name: 'Kids' }, { Id: 35, Name: 'Komedie' } ].map(getGenreName)).toEqual([ 'DiscoverGenreChildren', 'Komedie' ]);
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
