import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import React, { type FC, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { saveRequestSettings, useRequestSettings } from 'apps/modern/features/requests/api';
import QualityOptions from 'apps/modern/features/requests/QualityOptions';
import type { Disk, RequestSettings } from 'apps/modern/features/requests/types';
import { formatSpace } from 'apps/modern/features/requests/utils';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import StepTitle from './StepTitle';
import type { StepProps } from './types';

/** How much room there is, and that some of it always stays free. */
const Room: FC<{ disks: Disk[], keepFree: number }> = ({ disks, keepFree }) => {
    // Films and series mostly lie on the same disk
    const free = Math.min(...disks.map(i => i.FreeBytes).filter(i => typeof i === 'number'));
    return (
        <Alert severity={disks.some(i => i.IsNearlyFull) ? 'warning' : 'info'}>
            {Number.isFinite(free) && `${globalize.translate('ConnectedAppsRoom', formatSpace(free))} `}
            {globalize.translate(keepFree > 0 ? 'ConnectedAppsRoomKept' : 'ConnectedAppsRoomNotKept', keepFree)}
            {' '}
            <Link to='/requests' style={{ color: 'inherit' }}>{globalize.translate('ConnectedAppsRoomChange')}</Link>
        </Alert>
    );
};

/** Which qualities people can choose. Radarr and Sonarr are told what that means for them. */
const QualityStep: FC<StepProps> = ({ onNext }) => {
    const { api } = useApi();
    const { data: settings, isPending, isError } = useRequestSettings(true);
    const [ picked, setPicked ] = useState<Pick<RequestSettings, 'Qualities' | 'UsualQuality'>>();
    const [ isSaving, setIsSaving ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);
    const onSave = useCallback(() => {
        if (!api || !settings) return;
        setIsSaving(true);
        setHasFailed(false);
        // Also when nothing was changed, because then it is what somebody wanted and no longer a guess
        saveRequestSettings(api, { ...settings, ...picked }).then(onNext).catch((err: unknown) => {
            console.error('[ConnectedApps] could not save the qualities', err);
            setHasFailed(true);
        }).finally(() => setIsSaving(false));
    }, [ api, onNext, picked, settings ]);

    return (
        <Stack spacing={3}>
            <StepTitle title={globalize.translate('QualitiesOffered')} text={globalize.translate('ConnectedAppsQualityText')} />
            {isPending && <Skeleton variant='rounded' height={280} aria-label={globalize.translate('ConnectedAppsLooking')} />}
            {(isError || hasFailed) && <Alert severity='error'>{globalize.translate('ConnectedAppsFailed')}</Alert>}
            {settings && <QualityOptions Qualities={picked?.Qualities ?? settings.Qualities} UsualQuality={picked?.UsualQuality ?? settings.UsualQuality} sizes={settings.Sizes} isBusy={isSaving} hasTitle onChange={setPicked} />}
            {settings && <Room disks={settings.Disks} keepFree={settings.KeepFreeGigabytes} />}
            <div><Button onClick={isError ? onNext : onSave} disabled={isPending || isSaving} sx={{ minHeight: 48 }}>{globalize.translate(isError ? 'ConnectedAppsAnyway' : 'Next')}</Button></div>
        </Stack>
    );
};

export default QualityStep;
