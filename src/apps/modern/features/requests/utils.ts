import { isAxiosError } from 'axios';

import globalize from 'lib/globalize';

import type { SocialUpdate } from '../social/types';

import type { MediaRequest, RequestState } from './types';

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

/** What to tell somebody the moment it happens. */
export const getNoticeText = ({ AskedBy, Title, RequestState: state }: SocialUpdate) => {
    if (!Title) return null;
    if (state === 'Waiting' && AskedBy) return globalize.translate('RequestAskedToast', AskedBy, Title);
    if (state === 'OnItsWay') return globalize.translate('RequestApprovedToast', Title);
    if (state === 'Declined') return globalize.translate('RequestDeclinedToast', Title);
    if (state === 'Arrived') return globalize.translate('RequestArrivedToast', Title);
    return null;
};

/** What Radarr or Sonarr had to say is only sent to administrators. */
export const getErrorText = (err: unknown) => {
    const reason: unknown = isAxiosError(err) && err.response?.status === 502 ? err.response.data : null;
    return typeof reason === 'string' && reason ? globalize.translate('RequestFailedReason', reason) : globalize.translate('RequestFailed');
};
