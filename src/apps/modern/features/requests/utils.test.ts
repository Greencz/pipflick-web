import { describe, expect, it, vi } from 'vitest';

import { formatSize, getExpectation, isBetter } from './quality';
import type { FoundMedia, MediaRequest, QualityOffer } from './types';
import { canRetry, countNews, describeWish, formatNumbers, formatSpace, getDownloadDetails, getEpisodesText, getErrorText, getFoundText, getGenreName, getNextTryText, getOthersText, getOutcomeText, getProgressText, getSeasonFans, getSeasonsText, getShortText, getStateText, groupRequests, isMeToo, withRequests } from './utils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, ...params: unknown[]) => [ key, ...params ].join('|'), getCurrentLocale: () => 'en-us' } }));
vi.mock('scripts/datetime', () => ({ toLocaleDateString: (date: Date) => date.toISOString().slice(0, 10) }));
vi.mock('../statistics/utils', () => ({ formatMinutes: (minutes: number) => `${minutes}m` }));

const request = (UserId: string, State: MediaRequest['State'], IsNews = false) => ({ UserId, State, IsNews }) as MediaRequest;

describe('requests', () => {
    it('says what can be watched while the rest of a series comes', () => {
        const show = { Kind: 'Series', State: 'OnItsWay', EpisodesHere: 14, EpisodesWanted: 22 } as MediaRequest;
        expect(getEpisodesText(show)).toBe('RequestEpisodesHere|14|22');
        expect(getEpisodesText({ ...show, EpisodesHere: 0 })).toBe('');
        expect(getEpisodesText({ ...show, State: 'Arrived' })).toBe('');
        expect(getEpisodesText({ ...show, Kind: 'Movie' })).toBe('');
    });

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

    it('says how long it takes and what happens when it is slow', () => {
        const on = (more: Partial<MediaRequest>) => ({ State: 'OnItsWay', Step: 'Downloading', Problem: 'None', ...more }) as MediaRequest;
        expect(getDownloadDetails(on({ MinutesLeft: 3, Size: 2.3e9, SizeLeft: 0.8e9, Quality: 'Hd' }))).toBe('RequestTimeLeft|3m · RequestSizeOf|1.5 GB|2.3 GB · QualityHd');
        expect(getDownloadDetails(on({}))).toBe('');
        expect(getShortText(on({ MinutesLeft: 3 }))).toBe('RequestTimeLeft|3m');
        expect(getShortText(on({ MinutesLeft: 900, Problem: 'Slow' }))).toBe('RequestShortSlow');
        expect(getShortText(on({ Problem: 'Paused' }))).toBe('RequestShortStuck');
        const now = Date.parse('2026-01-01T10:00:00Z');
        expect(getNextTryText('2026-01-01T10:11:30Z', now)).toBe('RequestNextTry|12m');
        expect(getNextTryText('2026-01-01T09:59:00Z', now)).toBe('RequestTryingNow');
        expect(getNextTryText(null, now)).toBe('RequestOnlyCopy');
    });

    it('expects a size and a time only when it can', () => {
        const offer = { Qualities: [ { Quality: 'Hd', MegabytesPerMinute: 20 } ], Usual: 'Hd', MegabytesPerSecond: 10, CanChange: false } as QualityOffer;
        expect(getExpectation(offer, 'Hd', 113)).toEqual({ size: '2.3 GB', time: '6m' });
        expect(getExpectation({ ...offer, MegabytesPerSecond: null }, 'Hd', 113)).toEqual({ size: '2.3 GB', time: undefined });
        expect(getExpectation(offer, 'Uhd', 113)).toEqual({});
        expect(getExpectation(offer, 'Hd', null)).toEqual({});
        expect([ formatSize(4e8), formatSize(15.2e9), formatSize(1.96e9) ]).toEqual([ '400 MB', '15 GB', '2 GB' ]);
        expect([ isBetter('FullHd', 'Hd'), isBetter('Hd', 'Hd'), isBetter('Sd', 'Hd'), isBetter('Hd', null) ]).toEqual([ true, false, false, false ]);
    });

    it('puts what happens right now on something that was found earlier', () => {
        const found = { Kind: 'Movie', ExternalId: 19, State: 'None', IsComing: false, AskedBy: [] as string[], Progress: 3 } as unknown as FoundMedia;
        const ask = (UserId: string, State: MediaRequest['State'], Progress?: number) => ({ Kind: 'Movie', ExternalId: 19, UserId, UserName: UserId, State, Progress }) as MediaRequest;
        expect(withRequests(found, [], 'anna')).toBe(found);
        expect(withRequests(found, [ ask('anna', 'OnItsWay', 40) ], 'anna')).toMatchObject({ State: 'OnItsWay', Progress: 40, Request: { UserId: 'anna' } });
        // What was declined for me is still on its way for somebody else
        expect(withRequests(found, [ ask('anna', 'Declined'), ask('ben', 'OnItsWay', 7) ], 'anna')).toMatchObject({ State: 'Declined', IsComing: true, Request: { UserId: 'ben' } });
        expect(withRequests(found, [ ask('anna', 'Arrived') ], 'anna').Request?.State).toBe('Arrived');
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
        const ask = (UserName: string, Seasons: number[]) => ({ Kind: 'Series', ExternalId: 1, State: 'OnItsWay', UserId: UserName, UserName, Seasons, WantsNewEpisodes: false }) as MediaRequest;
        const groups = groupRequests([ ask('anna', [ 1 ]), ask('ben', [ 2 ]), ask('cyril', [ 1 ]) ]);
        expect(groups.map(i => i.map(j => j.UserName).join())).toEqual([ 'anna,cyril', 'ben' ]);

        // Whoever only looks after their own sees every title once
        const mine = groupRequests([ ask('anna', [ 1 ]), ask('ben', [ 2 ]), ask('cyril', [ 1 ]) ], 'anna');
        expect(mine.map(i => i.map(j => j.UserName).join())).toEqual([ 'anna,ben,cyril' ]);
        expect(getOthersText(mine[0][0], mine[0].slice(1, 2), true)).toBe('ben: RequestOneSeason|2');
        expect(getOthersText(mine[0][0], mine[0].slice(2), true)).toBe('RequestAlsoBy|cyril');
        expect(getSeasonFans(2, mine[0])).toEqual([ 'ben' ]);
    });

    it('says what comes after a download that failed', () => {
        const failed = (Step: MediaRequest['Step']) => ({ State: 'OnItsWay', Step, Problem: 'DownloadFailed' }) as MediaRequest;
        expect(getProgressText(failed('Downloading'))).toBe('RequestProblemDownloadFailed');
        expect(getProgressText(failed('Searching'))).toBe('RequestFailedLooking');
        expect(getShortText(failed('Searching'))).toBe('RequestShortNothing');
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
