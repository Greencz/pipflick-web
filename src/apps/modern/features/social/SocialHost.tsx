import React, { type FC, useEffect } from 'react';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { refreshRequests } from '../requests/api';
import AskHost from '../requests/AskHost';
import { getNoticeText } from '../requests/utils';
import { useHiddenTitles } from '../statistics/api';

import { refreshFriends, refreshLists } from './api';
import SaveDialog from './SaveDialog';
import type { SocialUpdate } from './types';

/** Listens for what friends do, and asks where to save something. Present on every page. */
const SocialHost: FC = () => {
    const { __legacyApiClient__: apiClient, user } = useApi();
    useHiddenTitles();

    useEffect(() => {
        if (!apiClient || !user) return;
        return apiClient.subscribe([ 'Social' ], ({ Data }) => {
            const update = Data as SocialUpdate | undefined;
            if (update?.Part === 'Lists') {
                void refreshLists();
                return;
            }
            if (update?.Part === 'Requests') {
                void refreshRequests();
                const text = getNoticeText(update);
                if (text) toast(text);
                return;
            }
            void refreshFriends();
            if (update?.AskedBy) toast(globalize.translate('FriendAskedToast', update.AskedBy));
        });
    }, [ apiClient, user ]);

    return user ? <><SaveDialog /><AskHost /></> : null;
};

export default SocialHost;
