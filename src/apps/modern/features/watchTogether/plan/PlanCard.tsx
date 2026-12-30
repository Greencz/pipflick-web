import Event from '@mui/icons-material/Event';
import EventAvailable from '@mui/icons-material/EventAvailable';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import { useAppState } from 'apps/modern/features/phone/api';
import { isInApp } from 'apps/modern/features/phone/phone';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import type { WatchGroup } from '../types';
import { listNames } from '../utils';
import { cancelPlan } from './api';
import { addToCalendar, getCalendarEvent } from './calendar';
import { getMyAnswer, getPlanTitle } from './describePlan';
import PlanAnswer from './PlanAnswer';
import { startPlan } from './startPlan';
import { describeTime } from './time';
import type { WatchPlan } from './types';
import { usePlanTime } from './usePlanTime';

interface PlanCardProps {
    group: WatchGroup
    plan: WatchPlan
    onChange: () => void
}

/** When the group meets, who comes, and one button once it is time. */
const PlanCard: FC<PlanCardProps> = ({ group, plan, onChange }) => {
    const { api, user } = useApi();
    const [ isCancelling, setIsCancelling ] = useState(false);
    const [ isBusy, setIsBusy ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);
    const isNow = usePlanTime(plan);
    const { data: app } = useAppState();
    const answer = getMyAnswer(plan, user?.Id);
    const canAddToCalendar = !isNow && answer !== false && (!isInApp() || !!app?.canAddToCalendar);
    // Without a title, choosing one is what comes next. Whoever did not answer yet does that first
    const hasStep = isNow || plan.IsOpen;
    const isStep = isNow || answer === true;
    const chooseLabel = group.SuggestionCount ? globalize.translate('ChooseCount', group.SuggestionCount) : globalize.translate('Choose');

    const run = useCallback((action: () => Promise<void>) => {
        setIsBusy(true);
        setHasFailed(false);
        action().catch((err: unknown) => {
            console.error('[PlanCard] that failed', err);
            setHasFailed(true);
        }).finally(() => setIsBusy(false));
    }, []);
    const onStart = useCallback(() => run(() => startPlan(api!, user!.Id!, group)), [ api, group, run, user ]);
    const onCancel = useCallback(() => {
        if (!isCancelling) {
            setIsCancelling(true);
            return;
        }
        run(async () => {
            await cancelPlan(api!, group.Id);
            toast(globalize.translate('PlanCancelledIt'));
        });
    }, [ api, group.Id, isCancelling, run ]);

    const onCalendar = useCallback(() => {
        addToCalendar(getCalendarEvent(group, plan, user?.Id)).catch((err: unknown) => {
            console.error('[PlanCard] no calendar', err);
            toast(globalize.translate('PlanCalendarFailed'));
        });
    }, [ group, plan, user?.Id ]);

    const getNames = (ids: string[]) => listNames(group.Members.filter(i => ids.includes(i.UserId)).map(i => (i.UserId === user?.Id ? globalize.translate('PlanMe') : i.Name)));
    const silent = group.Members.filter(i => !plan.Coming.includes(i.UserId) && !plan.NotComing.includes(i.UserId)).map(i => i.UserId);
    const lines = [ [ 'PlanComing', plan.Coming ], [ 'PlanNotComing', plan.NotComing ], [ 'PlanSilent', silent ] ] as const;

    return (
        <Paper component='section' aria-labelledby='plan-title' sx={{ p: 2, borderRadius: 3, bgcolor: 'rgba(255, 255, 255, 0.07)', backgroundImage: 'none' }}>
            <Stack spacing={1.5}>
                <Stack direction='row' spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                    <Event sx={{ mt: 0.25 }} />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography id='plan-title' variant='h3' sx={{ fontSize: '1.1rem', fontWeight: 700, overflowWrap: 'anywhere' }}>{getPlanTitle(plan)}</Typography>
                        <Typography sx={{ '&::first-letter': { textTransform: 'uppercase' } }}>{describeTime(plan.StartsAt)}</Typography>
                    </Box>
                </Stack>
                <Box>
                    {lines.map(([ key, ids ]) => ids.length > 0 && (
                        <Typography key={key} variant='body2' sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{globalize.translate(key, getNames([ ...ids ]))}</Typography>
                    ))}
                </Box>
                {hasFailed && <Alert severity='error'>{globalize.translate('WatchTogetherFailed')}</Alert>}
                {hasStep && (
                    <Button variant={isStep ? 'contained' : 'outlined'} size='large' onClick={onStart} disabled={isBusy} sx={{ minHeight: 56, overflowWrap: 'anywhere' }}>
                        {plan.Pick ? globalize.translate('ChoosePlay', plan.Pick.Name) : chooseLabel}
                    </Button>
                )}
                <PlanAnswer groupId={group.Id} answer={answer} isQuiet={hasStep && isStep} />
                {canAddToCalendar && <Button color='inherit' startIcon={<EventAvailable />} onClick={onCalendar} sx={{ minHeight: 44 }}>{globalize.translate('PlanCalendar')}</Button>}
                <Stack direction='row' spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <Button color='inherit' onClick={onChange} disabled={isBusy} sx={{ flexGrow: 1, minHeight: 44 }}>{globalize.translate('PlanChange')}</Button>
                    <Button color='error' variant={isCancelling ? 'contained' : 'text'} onClick={onCancel} disabled={isBusy} sx={{ flexGrow: 1, minHeight: 44, ...(isCancelling ? {} : { color: '#ff9a92' }) }}>
                        {globalize.translate(isCancelling ? 'PlanCancelSure' : 'PlanCancel')}
                    </Button>
                </Stack>
            </Stack>
        </Paper>
    );
};

export default PlanCard;
