import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import Warning from '@mui/icons-material/Warning';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import ConfirmDialog from 'components/ConfirmDialog';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { saveApp, useAppHealth } from './api';
import FolderReport from './FolderReport';
import { ProblemNotes, StateNote } from './Notes';
import type { AppKind, ConnectedApp, SetupStep } from './types';
import { getStanding, isAppSet, isFolderFine, type Standing } from './utils';

const LOOKS: Record<Standing, { icon: ReactNode, color: string }> = {
    Works: { icon: <CheckCircle fontSize='small' />, color: 'success.light' },
    Unfinished: { icon: <Warning fontSize='small' />, color: 'warning.light' },
    Broken: { icon: <ErrorIcon fontSize='small' />, color: 'error.light' },
    Off: { icon: <RadioButtonUnchecked fontSize='small' />, color: 'text.secondary' }
};

const getSetupPath = (step: SetupStep) => `/dashboard/apps/setup?step=${step}`;

interface HealthCardProps {
    kind: AppKind
    app: ConnectedApp
    /** Also offers to forget the app. */
    canDisconnect?: boolean
}

/** What works in one app, what does not, and what to do next. */
const HealthCard: FC<HealthCardProps> = ({ kind, app, canDisconnect }) => {
    const { api } = useApi();
    const isSet = isAppSet(app);
    const { data: health, isFetching, isError } = useAppHealth(kind, isSet);
    const [ isAsking, setIsAsking ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    const onAsk = useCallback(() => setIsAsking(true), []);
    const onKeep = useCallback(() => setIsAsking(false), []);
    const onDisconnect = useCallback(() => {
        setIsAsking(false);
        if (!api) return;
        setHasFailed(false);
        saveApp(api, kind, { Url: '', QualityProfileId: null, RootFolder: null, LanguageProfileId: null }).catch((err: unknown) => {
            console.error('[ConnectedApps] could not disconnect', err);
            setHasFailed(true);
        });
    }, [ api, kind ]);

    const id = `health${kind}`;
    const isLooking = isSet && isFetching;
    const standing = isSet && health ? getStanding(health) : 'Off';
    // The qualities belong to PipFlick, whatever profile the app has for itself
    const choice = health?.Check.LanguageProfiles?.find(i => i.Id === app.LanguageProfileId)?.Name;
    const isPending = isSet && !health && !isError;
    const shown = isError ? 'Unknown' : standing;
    const { icon, color } = LOOKS[standing];
    const folders = health?.Folders.filter(i => !isFolderFine(i)) ?? [];
    return (
        <Paper component='section' aria-labelledby={id} aria-busy={isLooking} sx={{ p: 2.5, borderRadius: 3 }}>
            <Stack spacing={2}>
                <div>
                    <Stack direction='row' sx={{ gap: 1, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                        <Typography id={id} variant='h2' sx={{ m: 0 }}>{kind}</Typography>
                        <Stack direction='row' spacing={0.75} role='status' sx={{ alignItems: 'center', color: isLooking || isError ? 'text.secondary' : color }}>
                            {!isLooking && !isError && icon}
                            <Typography>{globalize.translate(isLooking ? 'ConnectedAppsLooking' : `ConnectedAppsStanding${shown}`)}</Typography>
                        </Stack>
                    </Stack>
                    <Typography color='textSecondary'>{globalize.translate(`ConnectedApps${kind}Help`)}</Typography>
                    {isSet && (
                        <Typography variant='body2' color='textSecondary' sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>
                            {[ app.Url, health?.Check.Version && globalize.translate('ConnectedAppsVersion', health.Check.Version), choice ].filter(Boolean).join(', ')}
                        </Typography>
                    )}
                </div>
                {isPending && <Skeleton variant='rounded' height={60} aria-hidden />}
                {(isError || hasFailed) && <Alert severity='error'>{globalize.translate('ConnectedAppsFailed')}</Alert>}
                {isSet && health && health.Check.State !== 'Connected' && <StateNote kind={kind} check={health.Check} />}
                {isSet && health && <ProblemNotes kind={kind} problems={health.Check.Problems} />}
                {isSet && health?.Check.State === 'Connected' && health.Folders.map(folder => <FolderReport key={folder.Source} viewer={kind} folder={folder} isShort />)}
                <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
                    {folders.length > 0 && <Button component={Link} to={getSetupPath(`${kind}Folder`)} sx={{ minHeight: 44 }}>{globalize.translate('ConnectedAppsHowToFix')}</Button>}
                    <Button component={Link} to={getSetupPath(kind)} variant={isSet ? 'outlined' : 'contained'} color={isSet ? 'inherit' : 'primary'} aria-label={`${kind}: ${globalize.translate(isSet ? 'ConnectedAppsChange' : 'ConnectedAppsConnect')}`} sx={{ minHeight: 44 }}>
                        {globalize.translate(isSet ? 'ConnectedAppsChange' : 'ConnectedAppsConnect')}
                    </Button>
                    {isSet && canDisconnect && <Button variant='text' color='inherit' onClick={onAsk} aria-label={`${kind}: ${globalize.translate('ConnectedAppsDisconnect')}`} sx={{ minHeight: 44 }}>{globalize.translate('ConnectedAppsDisconnect')}</Button>}
                </Stack>
            </Stack>
            <ConfirmDialog
                open={isAsking}
                title={globalize.translate('ConnectedAppsDisconnectTitle', kind)}
                text={globalize.translate('ConnectedAppsDisconnectText', kind)}
                confirmButtonText={globalize.translate('ConnectedAppsDisconnect')}
                onCancel={onKeep}
                onConfirm={onDisconnect}
            />
        </Paper>
    );
};

export default HealthCard;
