import ArrowBack from '@mui/icons-material/ArrowBack';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import Search from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import globalize from 'lib/globalize';

import FindSubtitles from './FindSubtitles';
import { isSubtitlesPanelOpen, setSubtitlesPanelOpen, subscribeToSubtitlesPanel } from './panel';
import { TRACK_OFF, usePlayerSubtitles } from './usePlayerSubtitles';
import { formatTiming } from './utils';

import './subtitlesPanel.scss';

/** Milliseconds, the first two make the subtitles earlier. */
const STEPS = [ -1000, -100, 100, 1000 ];

interface TrackProps {
    index: number
    title: string
    isOn: boolean
    onSelect: (index: number) => void
}

const Track: FC<TrackProps> = ({ index, title, isOn, onSelect }) => {
    const onClick = useCallback(() => onSelect(index), [ index, onSelect ]);
    return (
        <ListItemButton role='menuitemradio' aria-checked={isOn} selected={isOn} onClick={onClick} sx={{ minHeight: 48, borderRadius: 1 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>{isOn && <Check />}</ListItemIcon>
            <ListItemText primary={title} slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } } }} />
        </ListItemButton>
    );
};

interface TimingProps {
    timing: number
    onMove: (milliseconds: number) => void
}

const Timing: FC<TimingProps> = ({ timing, onMove }) => {
    const onReset = useCallback(() => onMove(0), [ onMove ]);
    return (
        <Box sx={{ px: 2, py: 1.5 }}>
            <Stack direction='row' sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}>
                <Typography variant='body2' color='textSecondary'>{globalize.translate('SubtitlesEarlier')}</Typography>
                <Typography aria-live='polite' sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatTiming(timing)}</Typography>
                <Typography variant='body2' color='textSecondary'>{globalize.translate('SubtitlesLater')}</Typography>
            </Stack>
            <Stack direction='row' spacing={1} sx={{ mt: 0.5 }}>
                {STEPS.map(step => (
                    <Button
                        key={step}
                        variant='outlined'
                        color='inherit'
                        // eslint-disable-next-line react/jsx-no-bind
                        onClick={() => onMove(timing + step)}
                        sx={{ flex: 1, minWidth: 0, minHeight: 44, px: 0.5, textTransform: 'none' }}
                    >
                        {formatTiming(step)}
                    </Button>
                ))}
            </Stack>
            <Typography variant='body2' color='textSecondary' sx={{ mt: 1 }}>
                {timing ? (
                    <Button size='small' variant='text' color='inherit' onClick={onReset} sx={{ ml: -0.5, minHeight: 36 }}>{globalize.translate('SubtitlesTimingReset')}</Button>
                ) : globalize.translate('SubtitlesTimingHint')}
            </Typography>
        </Box>
    );
};

const OpenPanel: FC = () => {
    const { state, select, selectSecond, move, add } = usePlayerSubtitles();
    const [ isFinding, setIsFinding ] = useState(false);

    const onClose = useCallback(() => setSubtitlesPanelOpen(false), []);
    const onFind = useCallback(() => setIsFinding(true), []);
    const onBack = useCallback(() => setIsFinding(false), []);
    const onSecondChange = useCallback((e: ChangeEvent<HTMLInputElement>) => selectSecond(Number(e.target.value)), [ selectSecond ]);
    const onAdded = useCallback(async (index: number) => {
        await add(index);
        setIsFinding(false);
    }, [ add ]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            onClose();
        };
        const onPointerDown = (e: PointerEvent) => {
            // A menu opened from the panel is outside of it
            if (!(e.target instanceof Element) || e.target.closest('.subtitlesPanel, .btnSubtitles, .MuiPopover-root')) return;
            onClose();
        };
        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('pointerdown', onPointerDown, true);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('pointerdown', onPointerDown, true);
        };
    }, [ onClose ]);

    if (!state) return null;

    return (
        <section className='subtitlesPanel' aria-label={globalize.translate('Subtitles')}>
            <Stack direction='row' sx={{ alignItems: 'center', pl: isFinding ? 0.5 : 2, pr: 0.5, py: 0.5 }}>
                {isFinding && <IconButton color='inherit' onClick={onBack} aria-label={globalize.translate('ButtonBack')} sx={{ width: 44, height: 44 }}><ArrowBack /></IconButton>}
                <Typography component='h2' sx={{ flexGrow: 1, fontWeight: 700 }}>{globalize.translate(isFinding ? 'SubtitlesFind' : 'Subtitles')}</Typography>
                <IconButton color='inherit' onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>

            <Box className='subtitlesPanel-content'>
                {isFinding ? <FindSubtitles sourceId={state.sourceId} onAdded={onAdded} /> : (
                    <>
                        <List dense role='menu' sx={{ px: 0.5, pt: 0 }}>
                            <Track index={TRACK_OFF} title={globalize.translate('Off')} isOn={state.index === TRACK_OFF} onSelect={select} />
                            {state.tracks.map(track => (
                                <Track key={track.Index} index={track.Index ?? TRACK_OFF} title={track.DisplayTitle || ''} isOn={state.index === track.Index} onSelect={select} />
                            ))}
                        </List>
                        {state.secondTracks.length > 0 && (
                            <Box sx={{ px: 2, pb: 1.5 }}>
                                <TextField select fullWidth size='small' label={globalize.translate('SecondarySubtitles')} value={state.secondIndex} onChange={onSecondChange}>
                                    <MenuItem value={TRACK_OFF}>{globalize.translate('Off')}</MenuItem>
                                    {state.secondTracks.map(track => <MenuItem key={track.Index} value={track.Index}>{track.DisplayTitle}</MenuItem>)}
                                </TextField>
                            </Box>
                        )}
                        {state.canMove && (
                            <>
                                <Divider />
                                <Timing timing={state.timing} onMove={move} />
                            </>
                        )}
                        <Divider />
                        <Box sx={{ p: 1 }}>
                            <Button fullWidth variant='text' color='inherit' startIcon={<Search />} onClick={onFind} sx={{ minHeight: 48, justifyContent: 'flex-start', px: 1.5, textTransform: 'none' }}>
                                {globalize.translate('SubtitlesFind')}
                            </Button>
                        </Box>
                    </>
                )}
            </Box>
        </section>
    );
};

/** Subtitles while watching: which ones, their timing, and finding others. */
const SubtitlesPanel: FC = () => {
    const isOpen = useSyncExternalStore(subscribeToSubtitlesPanel, isSubtitlesPanelOpen);

    useEffect(() => () => setSubtitlesPanelOpen(false), []);

    return isOpen ? <OpenPanel /> : null;
};

export default SubtitlesPanel;
