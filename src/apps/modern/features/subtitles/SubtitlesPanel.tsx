import ArrowBack from '@mui/icons-material/ArrowBack';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import FormatSize from '@mui/icons-material/FormatSize';
import Search from '@mui/icons-material/Search';
import Translate from '@mui/icons-material/Translate';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import MenuList from '@mui/material/MenuList';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import React, { type ChangeEvent, type FC, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { getSubtitleFits, subscribeToSubtitleFits, type SubtitleFitState } from 'components/playback/subtitleFits';
import LookEditor from 'components/subtitleLook/LookEditor';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import FindSubtitles from './FindSubtitles';
import GetLanguage from './GetLanguage';
import { forgetLanguageJob, getJobText, getLanguageJob, isLanguageJobRunning, subscribeToLanguageJob } from './languageJob';
import LookSample from './LookSample';
import { isSubtitlesPanelOpen, setSubtitlesPanelOpen, subscribeToSubtitlesPanel } from './panel';
import { turnOnSubtitles } from './turnOnSubtitles';
import { useFitWatcher } from './useFitWatcher';
import { useKeyboardSpace } from './useKeyboardSpace';
import { useLookRoom } from './useLookRoom';
import { TRACK_OFF, usePlayerSubtitles } from './usePlayerSubtitles';
import { describeTrack, formatTiming, getTrackLanguages, getSubtitleKind, splitTracks } from './utils';

import './subtitlesPanel.scss';

/** Milliseconds, the first two make the subtitles earlier. */
const STEPS = [ -1000, -100, 100, 1000 ];

const FIT_TEXTS: Record<SubtitleFitState, string> = {
    Checking: 'SubtitlesFitChecking',
    Fits: 'SubtitlesFitYes',
    Corrected: 'SubtitlesFitMoved',
    DoesNotFit: 'SubtitlesFitNo',
    NotSure: 'SubtitlesFitNotSure'
};

interface TrackProps {
    index: number
    title: string
    details?: string[]
    fit?: SubtitleFitState
    isOn: boolean
    onSelect: (index: number) => void
}

const Track: FC<TrackProps> = ({ index, title, details, fit, isOn, onSelect }) => {
    const onClick = useCallback(() => onSelect(index), [ index, onSelect ]);
    return (
        <ListItemButton role='menuitemradio' aria-checked={isOn} selected={isOn} onClick={onClick} sx={{ minHeight: 48, borderRadius: 1 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>{isOn && <Check />}</ListItemIcon>
            <ListItemText
                primary={title}
                secondary={(details?.length || fit) && (
                    <>
                        {details?.join(' · ')}
                        {!!details?.length && fit && ' · '}
                        {fit && <span className={`subtitlesPanel-fit subtitlesPanel-fit-${fit}`}>{globalize.translate(FIT_TEXTS[fit])}</span>}
                    </>
                )}
                slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } }, secondary: { sx: { overflowWrap: 'anywhere' } } }}
            />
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

/** The tracks, how they look, others in the same languages, another language, or others in the language that was just added. */
type View = 'tracks' | 'look' | 'find' | 'language' | 'others';

const TITLES: Record<View, string> = {
    tracks: 'Subtitles',
    look: 'SubtitleLook',
    find: 'SubtitlesFind',
    language: 'SubtitlesGetLanguage',
    others: 'SubtitlesFind'
};

const OpenPanel: FC = () => {
    const { state, select, selectSecond, move } = usePlayerSubtitles();
    const fits = useSyncExternalStore(subscribeToSubtitleFits, getSubtitleFits);
    const job = useSyncExternalStore(subscribeToLanguageJob, getLanguageJob);
    const sourceId = state?.sourceId;
    const isLooking = isLanguageJobRunning(job) && job?.sourceId === sourceId;
    // Whoever comes back wants to know how far it is
    const [ view, setView ] = useState<View>(isLooking ? 'language' : 'tracks');
    const [ language, setLanguage ] = useState<string>();
    const [ isShowingWrong, setIsShowingWrong ] = useState(false);
    const panel = useRef<HTMLElement>(null);
    const hasState = !!state;

    const onClose = useCallback(() => setSubtitlesPanelOpen(false), []);
    const onFind = useCallback(() => setView('find'), []);
    const onLook = useCallback(() => setView('look'), []);
    const onLanguage = useCallback(() => setView('language'), []);
    const onChooseOthers = useCallback((tag: string) => {
        setLanguage(tag);
        setView('others');
    }, []);
    const onShowWrong = useCallback(() => setIsShowingWrong(i => !i), []);
    const onTracks = useCallback(() => {
        setView('tracks');
        // What is over has been read
        if (!isLanguageJobRunning(getLanguageJob())) forgetLanguageJob();
    }, []);
    const onBack = view === 'others' ? onLanguage : onTracks;
    useBackToClose(true, onClose);
    useBackToClose(view !== 'tracks', onTracks);
    useBackToClose(view === 'others', onLanguage);
    useKeyboardSpace(panel, view === 'language');
    useLookRoom(panel, view === 'look' && hasState);
    const onSecondChange = useCallback((e: ChangeEvent<HTMLInputElement>) => selectSecond(Number(e.target.value)), [ selectSecond ]);
    const onAdded = useCallback(async (index: number) => {
        if (sourceId) await turnOnSubtitles(sourceId, index);
        onTracks();
    }, [ onTracks, sourceId ]);
    const here = useMemo(() => getTrackLanguages(splitTracks(state?.tracks ?? [], fits, TRACK_OFF).good), [ fits, state?.tracks ]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            // A menu or dialog over the panel closes first
            if (e.key !== 'Escape' || (e.target instanceof Element && e.target.closest('.MuiModal-root'))) return;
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

    // The keys are for the panel as long as it is open, and for the film again afterwards
    useEffect(() => {
        const before = document.activeElement;
        return () => {
            const { activeElement } = document;
            if ((!activeElement || activeElement === document.body) && before instanceof HTMLElement) before.focus({ preventScroll: true });
        };
    }, []);
    useEffect(() => {
        // The field for a language takes the keys itself
        if (!panel.current || panel.current.contains(document.activeElement)) return;
        const target = panel.current.querySelector<HTMLElement>('[role=menuitemradio][aria-checked=true]') ?? panel.current;
        target.focus({ preventScroll: true });
    }, [ hasState, view ]);

    if (!state) return null;

    const locale = globalize.getCurrentLocale() || 'en';
    const translate = (key: string) => globalize.translate(key);
    const { good, wrong } = splitTracks(state.tracks, fits, state.index);
    const kind = getSubtitleKind(state.tracks.find(i => i.Index === state.index));
    const secondTracks = splitTracks(state.secondTracks, fits, state.secondIndex).good;
    const renderTrack = (track: MediaStream) => {
        const { name, details } = describeTrack(track, locale, translate);
        const index = track.Index ?? TRACK_OFF;
        return <Track key={index} index={index} title={name} details={details} fit={fits.get(index)?.State} isOn={state.index === index} onSelect={select} />;
    };

    const content = (
        <section ref={panel} tabIndex={-1} data-own-keys data-own-letters className={`subtitlesPanel subtitlesPanel-${view}`} aria-label={globalize.translate('Subtitles')}>
            <Stack direction='row' sx={{ alignItems: 'center', pl: view === 'tracks' ? 2 : 0.5, pr: 0.5, py: 0.5 }}>
                {view !== 'tracks' && <IconButton color='inherit' onClick={onBack} aria-label={globalize.translate('ButtonBack')} sx={{ width: 44, height: 44 }}><ArrowBack /></IconButton>}
                <Typography component='h2' sx={{ flexGrow: 1, fontWeight: 700 }}>{globalize.translate(TITLES[view])}</Typography>
                <IconButton color='inherit' onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>

            <Box className='subtitlesPanel-content'>
                {view === 'look' && <LookEditor kind={kind} />}
                {view === 'language' && <GetLanguage sourceId={state.sourceId} here={here} isInPlayer onChooseOthers={onChooseOthers} />}
                {view === 'find' && <FindSubtitles sourceId={state.sourceId} onAdded={onAdded} />}
                {view === 'others' && <FindSubtitles sourceId={state.sourceId} language={language} onAdded={onAdded} />}
                {view === 'tracks' && (
                    <>
                        <MenuList dense sx={{ px: 0.5, pt: 0 }}>
                            <Track index={TRACK_OFF} title={globalize.translate('Off')} isOn={state.index === TRACK_OFF} onSelect={select} />
                            {good.map(renderTrack)}
                            {isShowingWrong && wrong.map(renderTrack)}
                        </MenuList>
                        {wrong.length > 0 && (
                            <Button size='small' variant='text' color='inherit' onClick={onShowWrong} aria-expanded={isShowingWrong} sx={{ mx: 1, mb: 1, px: 1, minHeight: 44, fontSize: '0.9rem', textTransform: 'none', opacity: 0.75 }}>
                                {isShowingWrong ? globalize.translate('SubtitlesHideWrong') : globalize.translate('SubtitlesShowWrong', `${wrong.length}`)}
                            </Button>
                        )}
                        {secondTracks.length > 0 && (
                            <Box sx={{ px: 2, pb: 1.5 }}>
                                <TextField select fullWidth size='small' label={globalize.translate('SecondarySubtitles')} value={state.secondIndex} onChange={onSecondChange}>
                                    <MenuItem value={TRACK_OFF}>{globalize.translate('Off')}</MenuItem>
                                    {secondTracks.map(track => {
                                        const { name, details } = describeTrack(track, locale, translate);
                                        return <MenuItem key={track.Index} value={track.Index}>{[ name, ...details ].join(' · ')}</MenuItem>;
                                    })}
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
                            <Button fullWidth variant='text' color='inherit' startIcon={<FormatSize />} onClick={onLook} sx={{ minHeight: 48, justifyContent: 'flex-start', px: 1.5, textTransform: 'none', textAlign: 'start' }}>
                                {globalize.translate('SubtitleLook')}
                            </Button>
                            <Button fullWidth variant='text' color='inherit' startIcon={<Translate />} onClick={onLanguage} sx={{ minHeight: 48, justifyContent: 'flex-start', px: 1.5, textTransform: 'none', textAlign: 'start' }}>
                                {isLooking ? getJobText(job!) : globalize.translate('SubtitlesGetLanguage')}
                            </Button>
                            <Button fullWidth variant='text' color='inherit' startIcon={<Search />} onClick={onFind} sx={{ minHeight: 48, justifyContent: 'flex-start', px: 1.5, textTransform: 'none' }}>
                                {globalize.translate('SubtitlesFind')}
                            </Button>
                        </Box>
                    </>
                )}
            </Box>
        </section>
    );

    return (
        <>
            {view === 'look' && <LookSample kind={kind} />}
            {content}
        </>
    );
};

/** Subtitles while watching: which ones, their timing, and finding others. */
const SubtitlesPanel: FC = () => {
    const isOpen = useSyncExternalStore(subscribeToSubtitlesPanel, isSubtitlesPanelOpen);
    useFitWatcher();

    useEffect(() => () => setSubtitlesPanelOpen(false), []);

    return isOpen ? <OpenPanel /> : null;
};

export default SubtitlesPanel;
