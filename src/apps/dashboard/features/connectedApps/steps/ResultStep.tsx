import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { useAppHealth } from '../api';
import HealthCard from '../HealthCard';
import { APP_KINDS, type AppKind, type ConnectedApps } from '../types';
import { canGetSomething, getStanding, isAppSet } from '../utils';

import StepTitle from './StepTitle';
import type { StepProps } from './types';

/** What the three together come to. */
export const useSummary = (apps: ConnectedApps) => {
    const all: Record<AppKind, ReturnType<typeof useAppHealth>> = {
        Radarr: useAppHealth('Radarr', isAppSet(apps.Radarr)),
        Sonarr: useAppHealth('Sonarr', isAppSet(apps.Sonarr)),
        Bazarr: useAppHealth('Bazarr', isAppSet(apps.Bazarr))
    };
    const used = APP_KINDS.filter(kind => isAppSet(apps[kind]));
    const isLooking = used.some(kind => all[kind].isFetching);
    const troubled = used.filter(kind => {
        const { data, isError } = all[kind];
        return isError || (data && getStanding(data) !== 'Works');
    });
    const refetches = used.map(kind => all[kind].refetch);
    const canGet = canGetSomething(all.Radarr.data) || canGetSomething(all.Sonarr.data);
    const onCheck = () => {
        Promise.all(refetches.map(refetch => refetch())).catch(console.error);
    };
    return { used, isLooking, troubled, canGet, onCheck };
};

export const SummaryNote: FC<Pick<ReturnType<typeof useSummary>, 'used' | 'isLooking' | 'troubled'>> = ({ used, isLooking, troubled }) => {
    if (isLooking) return <Alert severity='info' role='status'>{globalize.translate('ConnectedAppsLookingAll')}</Alert>;
    if (!used.length) return <Alert severity='info' role='status'>{globalize.translate('ConnectedAppsNone')}</Alert>;
    if (troubled.length) return <Alert severity='warning' role='status'>{globalize.translate('ConnectedAppsSomeTrouble', troubled.join(', '))}</Alert>;
    return <Alert severity='success' role='status'>{globalize.translate('ConnectedAppsAllWork', used.join(', '))}</Alert>;
};

interface ResultStepProps extends StepProps {
    onDone: () => void
}

/** What works, what does not, and what to do next. */
const ResultStep: FC<ResultStepProps> = ({ apps, onNext, onDone }) => {
    const { used, isLooking, troubled, canGet, onCheck } = useSummary(apps);
    const onAgain = useCallback(() => onCheck(), [ onCheck ]);
    return (
        <Stack spacing={3}>
            <StepTitle title={globalize.translate('ConnectedAppsResultTitle')} />
            <SummaryNote used={used} isLooking={isLooking} troubled={troubled} />
            {APP_KINDS.map(kind => <HealthCard key={kind} kind={kind} app={apps[kind]} />)}
            <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
                {canGet && <Button onClick={onNext} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsToProof')}</Button>}
                {used.length > 0 && <Button variant='outlined' color='inherit' disabled={isLooking} onClick={onAgain} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsCheck')}</Button>}
                <Button variant={canGet ? 'text' : 'contained'} color={canGet ? 'inherit' : 'primary'} onClick={onDone} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsFinish')}</Button>
            </Stack>
        </Stack>
    );
};

export default ResultStep;
