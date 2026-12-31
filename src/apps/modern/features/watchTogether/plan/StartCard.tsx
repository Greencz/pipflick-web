import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import type { WatchGroup } from '../types';
import { getGroupName } from '../utils';
import { answerPlan } from './api';
import { describePlan } from './describePlan';
import { startPlan } from './startPlan';

interface StartCardProps {
    group: WatchGroup
    onHide: (group: WatchGroup) => void
}

/** The hour has come. Whoever presses first begins for everybody. */
const StartCard: FC<StartCardProps> = ({ group, onHide }) => {
    const { api, user } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);
    const onStart = useCallback(() => {
        setIsBusy(true);
        startPlan(api!, user!.Id!, group).catch((err: unknown) => {
            console.error('[StartCard] could not start', err);
            toast(globalize.translate('WatchTogetherFailed'));
        }).finally(() => setIsBusy(false));
    }, [ api, group, user ]);
    const onCannot = useCallback(() => {
        setIsBusy(true);
        answerPlan(api!, group.Id, false).then(() => toast(globalize.translate('PlanYouDont'))).catch((err: unknown) => {
            console.error('[StartCard] could not answer', err);
            toast(globalize.translate('WatchTogetherFailed'));
        }).finally(() => setIsBusy(false));
    }, [ api, group.Id ]);
    const onHideClick = useCallback(() => onHide(group), [ group, onHide ]);
    return (
        <Paper data-own-keys data-tv-card elevation={8} role='alert' className='watchTogetherCard' sx={{ px: 1.5, py: 1, borderRadius: 2, pointerEvents: 'auto' }}>
            <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{describePlan(group.Plan!)}</Typography>
            <Typography variant='body2' noWrap sx={{ color: 'text.secondary' }}>{globalize.translate('WatchTogetherWith', getGroupName(group, user?.Id))}</Typography>
            <Stack direction='row' spacing={1} className='watchTogetherCard-actions' sx={{ mt: 0.5 }}>
                <Button variant='contained' onClick={onStart} disabled={isBusy} sx={{ flexGrow: 1, minHeight: 44 }}>{globalize.translate(group.Plan!.Pick ? 'PlanStart' : 'Choose')}</Button>
                <Button color='inherit' onClick={onCannot} disabled={isBusy} sx={{ minHeight: 44 }}>{globalize.translate('PlanNo')}</Button>
                <Button data-tv-hide color='inherit' onClick={onHideClick} sx={{ minHeight: 44 }}>{globalize.translate('WatchTogetherNotNow')}</Button>
            </Stack>
        </Paper>
    );
};

export default StartCard;
