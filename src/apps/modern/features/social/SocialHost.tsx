import React, { type FC, useEffect } from 'react';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { refreshFriends, refreshLists } from './api';
import SaveDialog from './SaveDialog';
import type { SocialUpdate } from './types';

/** Listens for what friends do, and asks where to save something. Present on every page. */
const SocialHost: FC = () => {
    const { __legacyApiClient__: apiClient, user } = useApi();

    useEffect(() => {
        if (!apiClient || !user) return;
        return apiClient.subscribe([ 'Social' ], ({ Data }) => {
            const update = Data as SocialUpdate | undefined;
            if (update?.Part === 'Lists') {
                void refreshLists();
                return;
            }
            void refreshFriends();
            if (update?.AskedBy) toast(globalize.translate('FriendAskedToast', update.AskedBy));
        });
    }, [ apiClient, user ]);

    return user ? <SaveDialog /> : null;
};

export default SocialHost;
