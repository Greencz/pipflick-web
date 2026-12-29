import React, { type FC, useEffect } from 'react';

import { useApi } from 'hooks/useApi';

import { refreshRequests } from '../requests/api';
import AskHost from '../requests/AskHost';
import { useHiddenTitles } from '../statistics/api';
import SubtitlesDialog from '../subtitles/SubtitlesDialog';

import { refreshFriends, refreshLists } from './api';
import SaveDialog from './SaveDialog';
import type { SocialUpdate } from './types';

/** Loads again what friends changed, and asks where to save something. Present on every page. */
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
                return;
            }
            void refreshFriends();
        });
    }, [ apiClient, user ]);

    return user ? <><SaveDialog /><AskHost /><SubtitlesDialog /></> : null;
};

export default SocialHost;
