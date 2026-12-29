import CircularProgress from '@mui/material/CircularProgress';
import React, { type FC, useEffect, useState } from 'react';

import { useGroupPeople } from 'apps/modern/features/watchTogether/PresenceBar';
import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { LostConnection } from './lostConnection';
import PlayerNote from './PlayerNote';

const LOOK_EVERY = 500;
/** A server that is gone does not always say so. */
const ANSWER_WITHIN = 4000;

/** Whether the film should run here and does not. */
const isStuck = () => {
    const video = document.querySelector<HTMLVideoElement>('.htmlvideoplayer');
    const player = playbackManager.getCurrentPlayer() as { isPausedByPerson?: boolean } | null;
    if (!video || !player || player.isPausedByPerson || video.ended) return false;
    return !!video.error || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA;
};

const hasAnswer = (url: string) => Promise.race([
    fetch(url, { cache: 'no-store' }).then(response => response.ok, () => false),
    new Promise<boolean>(resolve => {
        setTimeout(() => resolve(false), ANSWER_WITHIN);
    })
]);

/** Says why the film stands still when the server is out of reach. It goes on by itself, see continueWithServer. */
const ConnectionNote: FC = () => {
    const { __legacyApiClient__: apiClient } = useApi();
    const { people } = useGroupPeople();
    const [ isLost, setIsLost ] = useState(false);

    useEffect(() => {
        if (!apiClient) return;
        const connection = new LostConnection();
        const timer = setInterval(() => {
            if (connection.look(isStuck(), Date.now())) {
                void hasAnswer(apiClient.getUrl('System/Ping')).then(answered => connection.note(answered));
            }
            setIsLost(connection.isLost);
        }, LOOK_EVERY);
        return () => clearInterval(timer);
    }, [ apiClient ]);

    // With others, the line about who waits for whom says it
    if (!isLost || people.length > 1) return null;

    return (
        <PlayerNote>
            <CircularProgress size={20} color='inherit' aria-hidden sx={{ flexShrink: 0 }} />
            <span>{globalize.translate('PlayerNoConnection')}</span>
        </PlayerNote>
    );
};

export default ConnectionNote;
