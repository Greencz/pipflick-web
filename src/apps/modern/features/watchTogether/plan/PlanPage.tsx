import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useMemo, useState } from 'react';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import PickIdeas from '../choose/PickIdeas';
import type { NewPick, WatchPick } from '../choose/types';
import type { WatchGroup, WatchItem } from '../types';
import { getPlanProblem, type PlanProblem, setPlan } from './api';
import { addDays, describeTime, fromFields, getUsualTime, toFields } from './time';

const DAYS = 3;
/** The clock in the field has to be seen on a dark page. */
const FIELD = { flex: '1 1 140px', '& input': { colorScheme: 'dark' } } as const;

interface Title {
    pick: NewPick
    name: string
}

const toTitle = ({ ItemId, Name, Link }: WatchPick): Title => ({
    name: Name,
    pick: ItemId ? { itemId: ItemId } : { link: { url: Link!.Url, kind: Link!.Kind, title: Link!.Title, runTimeTicks: Link!.RunTimeTicks ?? undefined, startMs: 0 } }
});

interface DayChipProps {
    day: string
    label: string
    isSelected: boolean
    onSelect: (day: string) => void
}

/** The usual colour under a finger is too dark for the text on it. */
const CHIP = {
    height: 44,
    borderRadius: 22,
    px: 0.5,
    fontSize: '1rem',
    '& .MuiChip-label::first-letter': { textTransform: 'uppercase' },
    '& .MuiChip-label': { display: 'block' },
    '&.MuiChip-colorPrimary, &.MuiChip-colorPrimary:hover, &.MuiChip-colorPrimary.Mui-focusVisible': { bgcolor: 'primary.main' }
} as const;

const DayChip: FC<DayChipProps> = ({ day, label, isSelected, onSelect }) => {
    const onClick = useCallback(() => onSelect(day), [ day, onSelect ]);
    return <Chip label={label} onClick={onClick} color={isSelected ? 'primary' : 'default'} aria-pressed={isSelected} sx={CHIP} />;
};

interface PlanPageProps {
    group: WatchGroup
    /** What the panel was opened for. */
    item?: WatchItem
    onDone: () => void
}

/** A day, a time and a title. Everybody in the group is told. */
const PlanPage: FC<PlanPageProps> = ({ group, item, onDone }) => {
    const { api } = useApi();
    const { Plan: plan } = group;
    const [ now ] = useState(() => new Date());
    const [ when, setWhen ] = useState(() => toFields(plan ? new Date(plan.StartsAt) : getUsualTime(now)));
    const [ title, setTitle ] = useState<Title | undefined>(() => {
        if (item) return { name: item.name, pick: item.link ? { link: item.link } : { itemId: item.id } };
        return plan?.Pick ? toTitle(plan.Pick) : undefined;
    });
    /** Whether the group chooses until then. */
    const [ isOpen, setIsOpen ] = useState(!title);
    const [ isPicking, setIsPicking ] = useState(false);
    const [ isBusy, setIsBusy ] = useState(false);
    const [ problem, setProblem ] = useState<PlanProblem>();

    const startsAt = fromFields(when.day, when.time);
    const isOver = !!startsAt && startsAt.getTime() <= Date.now();
    const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => {
        const date = addDays(now, i);
        const label = date.toLocaleDateString(globalize.getCurrentDateTimeLocale(), { weekday: 'long' });
        return { day: toFields(date).day, label: [ globalize.translate('PlanTodayOnly'), globalize.translate('PlanTomorrowOnly') ][i] ?? label };
    }), [ now ]);

    const onDay = useCallback((day: string) => setWhen(i => ({ ...i, day })), []);
    const onDayField = useCallback((e: ChangeEvent<HTMLInputElement>) => onDay(e.target.value), [ onDay ]);
    const onTime = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        const time = e.target.value;
        setWhen(i => ({ ...i, time }));
    }, []);
    const onWhat = useCallback((_: ChangeEvent, value: string) => {
        setIsOpen(value === 'open');
        setIsPicking(value !== 'open' && !title);
    }, [ title ]);
    const onPickOther = useCallback(() => setIsPicking(true), []);
    const onPick = useCallback((pick: NewPick, name: string) => {
        setTitle({ pick, name });
        setIsPicking(false);
        setProblem(undefined);
    }, []);
    const onError = useCallback((err: unknown) => console.error('[PlanPage] could not take it', err), []);
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        if (!startsAt || isBusy) return;
        setIsBusy(true);
        setProblem(undefined);
        setPlan(api!, group.Id, startsAt, isOpen ? undefined : title?.pick).then(() => {
            toast(globalize.translate('PlanSaved'));
            onDone();
        }).catch((err: unknown) => {
            console.error('[PlanPage] could not save', err);
            setProblem(getPlanProblem(err));
        }).finally(() => setIsBusy(false));
    }, [ api, group.Id, isBusy, isOpen, onDone, startsAt, title ]);

    return (
        <Stack spacing={3}>
            <Stack component='form' id='plan-form' spacing={3} onSubmit={onSubmit} noValidate>
                <Stack spacing={1.5}>
                    <Typography variant='h3' sx={{ fontSize: '1.1rem' }}>{globalize.translate('PlanWhen')}</Typography>
                    <Stack direction='row' spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                        {days.map(({ day, label }) => <DayChip key={day} day={day} label={label} isSelected={day === when.day} onSelect={onDay} />)}
                    </Stack>
                    <Stack direction='row' spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', pt: 0.5 }}>
                        <TextField type='date' label={globalize.translate('PlanDay')} value={when.day} onChange={onDayField} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: toFields(now).day } }} sx={FIELD} />
                        <TextField type='time' label={globalize.translate('PlanTime')} value={when.time} onChange={onTime} slotProps={{ inputLabel: { shrink: true } }} sx={FIELD} />
                    </Stack>
                    <Typography role='status' sx={{ color: isOver ? 'error.main' : 'text.secondary', '&::first-letter': { textTransform: 'uppercase' } }}>
                        {isOver && globalize.translate('PlanOver')}
                        {!isOver && startsAt && `${describeTime(startsAt, now)}. ${globalize.translate('PlanOwnTime')}`}
                    </Typography>
                </Stack>
                <Stack spacing={1}>
                    <Typography id='plan-what' variant='h3' sx={{ fontSize: '1.1rem' }}>{globalize.translate('PlanWhat')}</Typography>
                    <RadioGroup aria-labelledby='plan-what' value={isOpen ? 'open' : 'title'} onChange={onWhat}>
                        <FormControlLabel value='open' control={<Radio />} label={globalize.translate('PlanChooseLater')} sx={{ minHeight: 44 }} />
                        <FormControlLabel value='title' control={<Radio />} label={title?.name ?? globalize.translate('PlanChooseNow')} sx={{ minHeight: 44, '& .MuiFormControlLabel-label': { overflowWrap: 'anywhere' } }} />
                    </RadioGroup>
                    {!isOpen && title && !isPicking && (
                        <Button color='inherit' onClick={onPickOther} sx={{ alignSelf: 'flex-start', minHeight: 44 }}>{globalize.translate('PlanOtherTitle')}</Button>
                    )}
                </Stack>
            </Stack>
            {!isOpen && isPicking && <PickIdeas group={group} takenIds={[]} onPick={onPick} onError={onError} />}
            {problem && <Alert severity='error'>{globalize.translate({ BadTime: 'PlanOver', NotForEverybody: 'WatchLinkProblemNotForEverybody', Failed: 'WatchTogetherFailed' }[problem])}</Alert>}
            <Button type='submit' form='plan-form' variant='contained' size='large' disabled={isBusy || !startsAt || isOver || (!isOpen && !title)} sx={{ minHeight: 52 }}>
                {globalize.translate(plan ? 'PlanSaveChange' : 'PlanSave')}
            </Button>
        </Stack>
    );
};

export default PlanPage;
