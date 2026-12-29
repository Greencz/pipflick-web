import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import type { MediaRequest, Season, SeriesSeasons } from './types';
import { getSeasonFans, getStateText } from './utils';

/** What is known about a season: "3 of 9 episodes are here" */
const getSeasonText = ({ EpisodeCount, EpisodesHere, DateOut, State, Problem }: Season, fans: string[]) => {
    if (State !== 'None') return getStateText(State, null, Problem);
    if (fans.length) return globalize.translate('RequestComingFor', fans.join(', '));
    if (EpisodesHere) return EpisodeCount ? globalize.translate('RequestEpisodesHere', EpisodesHere, EpisodeCount) : globalize.translate('RequestSomeHere');
    if (DateOut && new Date(DateOut) > new Date()) return globalize.translate('RequestNotOut');
    return EpisodeCount ? globalize.translate('RequestEpisodes', EpisodeCount) : '';
};

interface SeasonRowProps {
    season: Season
    isChosen: boolean
    /** Who else waits for it. */
    fans: string[]
    onToggle: (number: number) => void
}

const SeasonRow: FC<SeasonRowProps> = ({ season, isChosen, fans, onToggle }) => {
    const onClick = useCallback(() => onToggle(season.Number), [ onToggle, season.Number ]);
    const isOpen = season.State === 'None';

    return (
        <ButtonBase
            role='checkbox'
            aria-checked={isOpen ? isChosen : true}
            disabled={!isOpen}
            onClick={onClick}
            sx={{ justifyContent: 'flex-start', gap: 1, width: '100%', minHeight: 52, px: 1, borderRadius: 2, textAlign: 'left', font: 'inherit', '&.Mui-focusVisible': { bgcolor: 'action.focus' } }}
        >
            <Checkbox checked={!isOpen || isChosen} disabled={!isOpen} tabIndex={-1} disableRipple slotProps={{ input: { 'aria-hidden': true } }} />
            <Typography component='span' sx={{ flexGrow: 1 }}>{globalize.translate('RequestOneSeason', season.Number)}</Typography>
            <Typography component='span' variant='body2' sx={{ color: season.State === 'Arrived' ? 'success.light' : 'text.secondary', textAlign: 'right' }}>{getSeasonText(season, fans)}</Typography>
        </ButtonBase>
    );
};

interface SeasonPickerProps {
    series: SeriesSeasons
    /** Some are on their way already, and these would come on top. */
    isMore: boolean
    /** What others asked for of the same series. */
    others: MediaRequest[]
    chosen: number[]
    onChoose: (numbers: number[]) => void
    wantsNew: boolean
    onWantsNew: (wantsNew: boolean) => void
}

/** Which seasons to ask for. Those that are here or on their way can't be chosen again. */
const SeasonPicker: FC<SeasonPickerProps> = ({ series, isMore, others, chosen, onChoose, wantsNew, onWantsNew }) => {
    const open = series.Seasons.filter(i => i.State === 'None').map(i => i.Number);
    const isAll = open.length > 0 && open.every(i => chosen.includes(i));

    const onToggle = useCallback((number: number) => {
        onChoose(chosen.includes(number) ? chosen.filter(i => i !== number) : [ ...chosen, number ]);
    }, [ chosen, onChoose ]);
    const onAll = useCallback(() => onChoose(isAll ? [] : open), [ isAll, onChoose, open ]);
    const onNew = useCallback((_: ChangeEvent, isOn: boolean) => onWantsNew(isOn), [ onWantsNew ]);

    return (
        <Stack sx={{ mb: 2 }}>
            <Stack direction='row' sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography id='season-picker-title' variant='h3' sx={{ fontSize: '1.05rem', fontWeight: 600 }}>{globalize.translate(isMore ? 'RequestSeasonsMore' : 'RequestSeasons')}</Typography>
                {open.length > 1 && <Button variant='text' color='inherit' onClick={onAll} sx={{ minHeight: 44 }}>{globalize.translate(isAll ? 'RequestChooseNone' : 'RequestChooseAll')}</Button>}
            </Stack>
            <Stack role='group' aria-labelledby='season-picker-title' sx={{ mx: -1 }}>
                {series.Seasons.map(season => <SeasonRow key={season.Number} season={season} isChosen={chosen.includes(season.Number)} fans={getSeasonFans(season.Number, others)} onToggle={onToggle} />)}
            </Stack>
            {!series.IsEnded && !series.WantsNewEpisodes && (
                <>
                    <FormControlLabel control={<Switch checked={wantsNew} onChange={onNew} />} label={globalize.translate('RequestNewEpisodes')} sx={{ minHeight: 48, mt: 1 }} />
                    <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('RequestNewEpisodesHelp')}</Typography>
                </>
            )}
            {series.WantsNewEpisodes && <Typography variant='body2' sx={{ mt: 1, color: 'text.secondary' }}>{globalize.translate('RequestNewEpisodesOn')}</Typography>}
        </Stack>
    );
};

export default SeasonPicker;
