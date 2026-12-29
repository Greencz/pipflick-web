import { type FC, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { loadGroups } from '../watchTogether/api';
import { useWatchTogether } from '../watchTogether/useWatchTogether';
import { isOthersLive } from '../watchTogether/utils';
import { watchTogether } from '../watchTogether/watchTogether';

import { getUnreadCount, markRead, markShown, refreshNotices, useNotices } from './api';
import { isAbout } from './describe';
import { closeRead, refreshPush } from './push';
import type { Notice, NoticeUpdate } from './types';
import { getNoticeText, openNotice } from './utils';

/** A card in the corner asks about these already, with buttons to join. */
const hasCard = ({ Event }: Notice) => Event === 'GroupInvited' || Event === 'GroupStarted';

/** Whether a page or a card says the same already, so that nobody reads it twice. */
const isSaidElsewhere = async (notice: Notice, userId: string) => {
    const { Event, Kind, Details } = notice;
    if (hasCard(notice)) return true;
    // Somebody who writes a lot is announced once
    if (Kind === 'Chat') return Details.Count > 1;
    const { isPanelOpen, panelPage, panelGroupId, connectedId } = watchTogether.getState();
    if (Event === 'ChoiceStarted') return isPanelOpen && panelPage === 'choose' && panelGroupId === Details.TargetId;
    if (Event !== 'PlanMade' && Event !== 'PlanChanged' && Event !== 'PlanSoon') return false;
    const groups = await loadGroups(userId);
    // The card with the button to begin is not there while the group watches something else
    if (Event === 'PlanSoon') return groups.some(group => group.Id === Details.TargetId && group.Id !== connectedId && !isOthersLive(group, userId));
    // The card of an invitation asks whether they come
    return groups.some(group => group.Id === Details.TargetId && !group.IsJoined);
};

/** Opens over whatever is on the screen, so nobody loses a film by pressing the message. */
const isPressable = ({ Kind, Event, Details }: Notice) => !!Details.TargetId && Event !== 'PlanCancelled' && (Kind === 'Group' || Kind === 'Plan');

/** Says what just happened, and knows what was seen. Present on every page, also in the player. */
const NoticeHost: FC = () => {
    const { api, __legacyApiClient__: apiClient, user } = useApi();
    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    const { isPanelOpen } = useWatchTogether();
    const { data } = useNotices();
    const userId = user?.Id;

    useEffect(() => {
        if (!api || !apiClient || !userId) return;
        return apiClient.subscribe([ 'Notifications' ], ({ Data }) => {
            void refreshNotices();
            const added = (Data as NoticeUpdate | undefined)?.Added;
            // eslint-disable-next-line compat/compat -- where it is missing, the page counts as visible
            if (!added || document.hidden) return;
            isSaidElsewhere(added, userId).then(isSaid => {
                if (isSaid) return;
                const text = getNoticeText(added);
                toast(isPressable(added) ? {
                    text,
                    action: globalize.translate(added.Event === 'ChoiceStarted' ? 'NoticeVote' : 'PlanShow'),
                    onAction: () => {
                        openNotice(api, added, navigate, userId).catch((err: unknown) => console.warn('[Notifications] could not open it', err));
                    }
                } : text);
            }).catch((err: unknown) => console.warn('[Notifications] could not announce it', err));
            markShown(api, [ added.Id ]).catch((err: unknown) => console.debug('[Notifications] could not tell that it was seen', err));
        });
    }, [ api, apiClient, navigate, userId ]);

    useEffect(() => {
        if (!api || !userId) return;
        refreshPush(api, userId).catch((err: unknown) => console.warn('[Notifications] could not refresh the address of this device', err));
    }, [ api, userId ]);

    // A message on the screen of the device was pressed while this page is open
    useEffect(() => {
        const onMessage = ({ data: message }: MessageEvent<{ type?: string, path?: string }>) => {
            if (message?.type === 'OpenNotice' && message.path) navigate(message.path.replace('#', ''));
        };
        // eslint-disable-next-line compat/compat -- not there without https
        const { serviceWorker } = navigator;
        serviceWorker?.addEventListener('message', onMessage);
        return () => serviceWorker?.removeEventListener('message', onMessage);
    }, [ navigate ]);

    // Whoever is on the page something is about has seen it
    useEffect(() => {
        if (!api || !data) return;
        const unread = data.pages.flatMap(page => page.Items).filter(i => !i.IsRead);
        const onLook = () => {
            // eslint-disable-next-line compat/compat -- where it is missing, the page counts as visible
            if (document.hidden) return;
            const seen = unread.filter(i => isAbout(i, pathname, search) || (isPanelOpen && (i.Kind === 'Group' || i.Kind === 'Plan'))).map(i => i.Id);
            if (seen.length) markRead(api, seen).catch((err: unknown) => console.warn('[Notifications] could not mark them as read', err));
        };
        onLook();
        closeRead(unread, getUnreadCount(data)).catch((err: unknown) => console.debug('[Notifications] could not tidy up the screen', err));
        document.addEventListener('visibilitychange', onLook);
        return () => document.removeEventListener('visibilitychange', onLook);
    }, [ api, data, isPanelOpen, pathname, search ]);

    return null;
};

export default NoticeHost;
