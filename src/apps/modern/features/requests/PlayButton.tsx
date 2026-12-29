import PlayArrow from '@mui/icons-material/PlayArrow';
import Button from '@mui/material/Button';
import React, { type FC, useCallback } from 'react';
import { Link } from 'react-router-dom';

import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import type { MediaRequest } from './types';

interface PlayButtonProps {
    request: MediaRequest
    onPlay?: () => void
    isWide?: boolean
}

/** Starts a film that came, or opens a series, where one chooses an episode. */
const PlayButton: FC<PlayButtonProps> = ({ request, onPlay, isWide }) => {
    const { __legacyApiClient__: apiClient } = useApi();
    const { ItemId: id, Kind: kind, Title: title } = request;
    const onClick = useCallback(() => {
        onPlay?.();
        playbackManager.play({ ids: [ id ], serverId: apiClient?.serverId() }).catch((err: unknown) => {
            console.error('[PlayButton] could not play', err);
        });
    }, [ apiClient, id, onPlay ]);
    const sx = { minHeight: 44, mt: isWide ? 'auto' : undefined };
    if (kind === 'Series') {
        const text = globalize.translate('RequestOpen');
        return <Button variant='contained' component={Link} to={`/details?id=${id}`} onClick={onPlay} fullWidth={isWide} aria-label={`${text}: ${title}`} sx={sx}>{text}</Button>;
    }
    const text = globalize.translate('Play');
    return <Button variant='contained' startIcon={<PlayArrow />} onClick={onClick} fullWidth={isWide} aria-label={`${text}: ${title}`} sx={sx}>{text}</Button>;
};

export default PlayButton;
