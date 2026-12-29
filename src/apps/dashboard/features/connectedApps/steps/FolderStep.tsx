import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { saveApp, useAppHealth } from '../api';
import FolderReport from '../FolderReport';
import { StateNote } from '../Notes';
import type { AppKind } from '../types';
import { getProblemText, isFolderFine } from '../utils';

import StepTitle from './StepTitle';
import type { StepProps } from './types';

/** Whether the app and PipFlick look at the same files. */
const FolderStep: FC<StepProps & { kind: AppKind }> = ({ apps, kind, onNext }) => {
    const { api } = useApi();
    const { data: health, isFetching, isError, refetch } = useAppHealth(kind);
    const [ hasFailed, setHasFailed ] = useState(false);
    const [ isSaving, setIsSaving ] = useState(false);

    const onCheck = useCallback(() => {
        void refetch();
    }, [ refetch ]);
    const onChoose = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        if (!api) return;
        setHasFailed(false);
        setIsSaving(true);
        saveApp(api, kind, { RootFolder: e.target.value }).catch((err: unknown) => {
            console.error('[ConnectedApps] could not save the folder', err);
            setHasFailed(true);
        }).finally(() => setIsSaving(false));
    }, [ api, kind ]);

    const all = health?.Check.RootFolders ?? [];
    const chosen = all.find(i => i === apps[kind].RootFolder) ?? '';
    const isBusy = isFetching || isSaving;
    const isFine = !!health?.Folders.length && health.Folders.every(isFolderFine);
    const hasNoFolder = health?.Check.State === 'Connected' && !health.Folders.length;
    return (
        <Stack spacing={3}>
            <StepTitle title={globalize.translate(`ConnectedApps${kind}FolderTitle`)} text={globalize.translate(`ConnectedApps${kind}FolderText`)} />
            {all.length > 1 && (
                <TextField select fullWidth label={globalize.translate('ConnectedAppsFolder')} value={chosen} onChange={onChoose} disabled={isBusy}>
                    {all.map(folder => <MenuItem key={folder} value={folder}>{folder}</MenuItem>)}
                </TextField>
            )}
            <Stack role='status' spacing={4} aria-busy={isBusy}>
                {isBusy && (
                    <div>
                        <Typography sx={{ mb: 1 }}>{globalize.translate('ConnectedAppsComparing')}</Typography>
                        <Skeleton variant='rounded' height={90} aria-hidden />
                    </div>
                )}
                {(isError || hasFailed) && !isBusy && <Alert severity='error'>{globalize.translate('ConnectedAppsFailed')}</Alert>}
                {!isBusy && health && health.Check.State !== 'Connected' && <StateNote kind={kind} check={health.Check} />}
                {!isBusy && hasNoFolder && <Alert severity='warning'>{getProblemText(kind, 'NoFolder')}</Alert>}
                {!isBusy && health?.Folders.map(folder => <FolderReport key={folder.Source} viewer={kind} folder={folder} isFull />)}
            </Stack>
            <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
                {(isFine || isBusy) && <Button key='next' onClick={onNext} disabled={isBusy} sx={{ minHeight: 48 }}>{globalize.translate('Next')}</Button>}
                <Button key='check' variant={isFine || isBusy ? 'outlined' : 'contained'} color={isFine || isBusy ? 'inherit' : 'primary'} disabled={isBusy} onClick={onCheck} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsCheck')}</Button>
                {!isFine && !isBusy && <Button key='anyway' variant='text' color='inherit' onClick={onNext} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsAnyway')}</Button>}
            </Stack>
        </Stack>
    );
};

export default FolderStep;
