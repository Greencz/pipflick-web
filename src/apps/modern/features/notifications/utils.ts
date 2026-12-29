import type { Api } from '@jellyfin/sdk/lib/api';
import { formatDistanceToNow, parseISO } from 'date-fns';
import type { NavigateFunction } from 'react-router-dom';

import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import { getLocaleWithSuffix } from 'utils/dateFnsLocale';

import { fetchGroups } from '../watchTogether/api';
import { getWatchingNames } from '../watchTogether/utils';
import { watchTogether } from '../watchTogether/watchTogether';

import { markRead } from './api';
import { describeNotice, fillWords, getNoticePath, LOCALE_KEY } from './describe';
import type { Notice } from './types';

export const getNoticeText = (notice: Notice) => fillWords(describeNotice(notice), key => (key === LOCALE_KEY ? globalize.getCurrentDateTimeLocale() ?? '' : globalize.translate(key)));

/** "2 minutes ago". Never in the future, when the clock of the server is a little ahead. */
export const getAgo = (date: string) => formatDistanceToNow(Math.min(parseISO(date).getTime(), Date.now()), getLocaleWithSuffix());

const isInDashboard = () => /^#\/(dashboard|metadata|configurationpage)/.test(window.location.hash);

/** Goes straight to the others if they are watching right now, otherwise shows the group. */
const openGroup = async (api: Api, notice: Notice, userId?: string, isJoining = false) => {
    const id = notice.Details.TargetId;
    const group = (await fetchGroups(api)).find(i => i.Id === id);
    if (!group) {
        toast(globalize.translate('NoticeGroupGone'));
        return;
    }
    const isVote = notice.Event === 'ChoiceStarted';
    const isHere = watchTogether.getState().connectedId === group.Id;
    if (isJoining && !isVote && !isHere && !group.Plan) {
        try {
            await watchTogether.connect(group.Id);
        } catch (err) {
            console.error('[Notifications] could not join', err);
            toast(globalize.translate('WatchTogetherFailed'));
            watchTogether.openPanel(undefined, group.Id);
        }
    } else if (!isVote && !isHere && group.IsJoined && group.IsLive && getWatchingNames(group, userId).length) {
        await watchTogether.open(group.Id);
    } else {
        watchTogether.openPanel(undefined, group.Id, isVote ? 'choose' : undefined);
    }
};

/** Opens what a notification is about, and remembers that it was read. Its button to join does so without asking again. */
export const openNotice = async (api: Api, notice: Notice, navigate: NavigateFunction, userId?: string, replace = false, isJoining = false) => {
    if (!notice.IsRead) {
        markRead(api, [ notice.Id ]).catch((err: unknown) => console.warn('[Notifications] could not mark it as read', err));
    }

    const path = getNoticePath(notice);
    if (path) {
        navigate(path, { replace });
        return;
    }
    // The panel of the groups is not in the dashboard
    if (replace || isInDashboard()) navigate('/home', { replace });
    if (notice.Details.TargetId) await openGroup(api, notice, userId, isJoining);
};
