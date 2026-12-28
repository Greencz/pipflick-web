import { describe, expect, it, vi } from 'vitest';

import type { MediaRequest } from './types';
import { countNews, getErrorText, getNoticeText, getStateText } from './utils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, ...params: unknown[]) => [ key, ...params ].join('|') } }));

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
        expect(getNoticeText({ Part: 'Requests', AskedBy: 'anna', Title: 'Metropolis', RequestState: 'Waiting' })).toBe('RequestAskedToast|anna|Metropolis');
        expect(getNoticeText({ Part: 'Requests', Title: 'Metropolis', RequestState: 'Arrived' })).toBe('RequestArrivedToast|Metropolis');
    });

    it('passes on why the app refused', () => {
        const error = (status: number, data: unknown) => Object.assign(new Error('x'), { isAxiosError: true, response: { status, data } });
        expect(getErrorText(error(502, 'Radarr has no folder set up'))).toBe('RequestFailedReason|Radarr has no folder set up');
        expect(getErrorText(error(502, ''))).toBe('RequestFailed');
        expect(getErrorText(new Error('x'))).toBe('RequestFailed');
    });
});
