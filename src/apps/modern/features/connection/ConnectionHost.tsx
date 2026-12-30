import CloudOff from '@mui/icons-material/CloudOff';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import React, { type FC, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import shell from 'scripts/shell';
import { queryClient } from 'utils/query/queryClient';

import { isInApp } from '../phone/phone';
import CardStack from '../watchTogether/CardStack';

import { onConnectionBack, watchConnection } from './connection';
import { useIsConnectionLost } from './useConnection';

/** A film says so by itself, in its own place. */
const FILM_PATHS = [ '/video', '/watch' ];

/** Says that PipFlick does not answer, and brings the page up to date when it does again. */
const ConnectionHost: FC = () => {
    const isLost = useIsConnectionLost();
    const { pathname } = useLocation();

    useEffect(watchConnection, []);
    useEffect(() => onConnectionBack(() => {
        queryClient.invalidateQueries().catch((err: unknown) => console.warn('[Connection] could not refresh', err));
        toast(globalize.translate('ConnectionBack'));
    }), []);

    if (!isLost || FILM_PATHS.includes(pathname)) return null;
    return (
        <CardStack isPatient>
            <Paper elevation={8} role='status' sx={{ p: 2, borderRadius: 3, pointerEvents: 'auto', display: 'flex', gap: 1.5 }}>
                <CloudOff aria-hidden />
                <div>
                    <Typography sx={{ fontWeight: 600 }}>{globalize.translate('ConnectionLost')}</Typography>
                    <Typography variant='body2' color='text.secondary'>{globalize.translate('ConnectionLostHelp')}</Typography>
                    {isInApp() && (
                        <Button variant='contained' onClick={shell.openDownloadManager} sx={{ mt: 1.5, minHeight: 48 }}>{globalize.translate('PhoneDownloads')}</Button>
                    )}
                </div>
            </Paper>
        </CardStack>
    );
};

export default ConnectionHost;
