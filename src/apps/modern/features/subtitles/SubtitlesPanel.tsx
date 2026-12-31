import ArrowBack from '@mui/icons-material/ArrowBack';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import Check from '@mui/icons-material/Check';
import Close from '@mui/icons-material/Close';
import FormatSize from '@mui/icons-material/FormatSize';
import Search from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import MenuList from '@mui/material/MenuList';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import React, { type FC, type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';
import { getSubtitleFits, subscribeToSubtitleFits, type SubtitleFitState } from 'components/playback/subtitleFits';
import LookEditor from 'components/subtitleLook/LookEditor';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import FilmLanguages, { LANGUAGE_OFF } from './FilmLanguages';
import FindSubtitles from './FindSubtitles';
import { getTitle, hasMouse, JobStatus } from './GetLanguage';
import { keepLanguage } from './keptLanguage';
import { forgetLanguageJob, getJobText, getLanguageJob, isLanguageJobRunning, startLanguageJob, subscribeToLanguageJob } from './languageJob';
import LookSample from './LookSample';
import { isSubtitlesPanelOpen, setSubtitlesPanelOpen, subscribeToSubtitlesPanel } from './panel';
import { turnOnSubtitles } from './turnOnSubtitles';
import { useFitWatcher } from './useFitWatcher';
import { useKeyboardSpace } from './useKeyboardSpace';
import { useLookRoom } from './useLookRoom';
import { TRACK_OFF, usePlayerSubtitles } from './usePlayerSubtitles';
import { describeTrack, formatTiming, getSubtitleKind, getTrackLanguage, getTrackLanguages, groupTracks, nameVersions, NO_LANGUAGE, pickTrack, splitTracks } from './utils';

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

const Fit: FC<{ fit: SubtitleFitState }> = ({ fit }) => <span className={`subtitlesPanel-fit subtitlesPanel-fit-${fit}`}>{globalize.translate(FIT_TEXTS[fit])}</span>;

interface VersionProps {
    index: number
    title: string
    fit?: SubtitleFitState
    isOn: boolean
    onSelect: (index: number) => void
}

const Version: FC<VersionProps> = ({ index, title, fit, isOn, onSelect }) => {
    const onClick = useCallback(() => onSelect(index), [ index, onSelect ]);
    return (
        <ListItemButton role='menuitemradio' aria-checked={isOn} selected={isOn} onClick={onClick} sx={{ minHeight: 48, borderRadius: 1 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>{isOn && <Check />}</ListItemIcon>
            <ListItemText
                primary={title}
                secondary={fit && <Fit fit={fit} />}
                slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } }, secondary: { sx: { overflowWrap: 'anywhere' } } }}
            />
        </ListItemButton>
    );
};

interface FieldProps {
    name: View
    label: string
    value: string
    note?: ReactNode
    onOpen: (view: View) => void
}

/** Shows what is chosen, and opens what else there is. */
const Field: FC<FieldProps> = ({ name, label, value, note, onOpen }) => {
    const onClick = useCallback(() => onOpen(name), [ name, onOpen ]);
    return (
        <ButtonBase type='button' data-field={name} onClick={onClick} className='subtitlesPanel-field'>
            <span>
                <small>{label}</small>
                <b>{value}</b>
                {note && <small className='subtitlesPanel-field-note'>{note}</small>}
            </span>
            <ArrowDropDown />
        </ButtonBase>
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

/** The settings, a list for one of them, how they look, others in all languages, or others in the language that was just added. */
type View = 'tracks' | 'language' | 'version' | 'second' | 'look' | 'find' | 'others';

const TITLES: Record<View, string> = {
    tracks: 'Subtitles',
    language: 'LabelLanguage',
    version: 'SubtitlesVersion',
    second: 'SubtitlesSecond',
    look: 'SubtitleLook',
    find: 'SubtitlesFind',
    others: 'SubtitlesFind'
};

const translate = (key: string) => globalize.translate(key);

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
    const { api } = useApi();
    /** Where the keys go back to. */
    const lastField = useRef<View | null>(null);
    const panel = useRef<HTMLElement>(null);
    const hasState = !!state;

    const onClose = useCallback(() => setSubtitlesPanelOpen(false), []);
    const onFind = useCallback(() => setView('find'), []);
    const onLook = useCallback(() => setView('look'), []);
    const onLanguage = useCallback(() => setView('language'), []);
    const onOpen = useCallback((field: View) => {
        lastField.current = field;
        setView(field);
    }, []);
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
    useKeyboardSpace(panel, view === 'language' || view === 'second');
    useLookRoom(panel, view === 'look' && hasState);
    const onAdded = useCallback(async (index: number) => {
        if (sourceId) await turnOnSubtitles(sourceId, index);
        onTracks();
    }, [ onTracks, sourceId ]);

    const locale = globalize.getCurrentLocale() || 'en';
    const { groups, wrong, complete, current, currentTag } = useMemo(() => {
        const tracks = state?.tracks ?? [];
        const split = splitTracks(tracks, fits, state?.index ?? TRACK_OFF);
        const playing = tracks.find(i => i.Index === state?.index);
        return {
            groups: groupTracks(isShowingWrong ? tracks : split.good),
            wrong: split.wrong,
            complete: getTrackLanguages(split.good),
            current: playing,
            currentTag: playing ? getTrackLanguage(playing) : LANGUAGE_OFF
        };
    }, [ fits, isShowingWrong, state?.index, state?.tracks ]);
    const { secondGroups, secondTag } = useMemo(() => {
        const tracks = state?.secondTracks ?? [];
        const playing = tracks.find(i => i.Index === state?.secondIndex);
        const all = groupTracks(splitTracks(tracks, fits, state?.secondIndex ?? TRACK_OFF).good);
        // The same language twice helps nobody
        if (!playing || getTrackLanguage(playing) !== currentTag) all.delete(currentTag);
        return { secondGroups: all, secondTag: playing ? getTrackLanguage(playing) : LANGUAGE_OFF };
    }, [ currentTag, fits, state?.secondIndex, state?.secondTracks ]);

    const nameGroup = useCallback((tag: string, tracks: MediaStream[] = []) => {
        if (tag !== NO_LANGUAGE) return getTitle(tag);
        // Many without a language have nothing in common, so their names are for the versions
        return tracks.length === 1 ? describeTrack(tracks[0], locale, translate).name : translate('SubtitlesNoName');
    }, [ locale ]);
    const toHere = useCallback((all: Map<string, MediaStream[]>) => [ ...all ].map(([ tag, tracks ]) => {
        let note: ReactNode;
        if (tracks.every(i => fits.get(i.Index ?? TRACK_OFF)?.State === 'DoesNotFit')) note = <Fit fit='DoesNotFit' />;
        else if (tracks.every(i => i.IsForced)) note = translate('SubtitlesForced');
        return { tag, name: tag === NO_LANGUAGE ? nameGroup(tag, tracks) : undefined, note };
    }), [ fits, nameGroup ]);
    const here = useMemo(() => toHere(groups), [ groups, toHere ]);
    const secondHere = useMemo(() => toHere(secondGroups), [ secondGroups, toHere ]);

    const onPickLanguage = useCallback((tag: string) => {
        if (tag === LANGUAGE_OFF) select(TRACK_OFF);
        else if (tag !== currentTag) select(pickTrack(groups.get(tag) ?? [], fits)?.Index ?? TRACK_OFF);
        if (tag !== NO_LANGUAGE) void keepLanguage(tag === LANGUAGE_OFF ? null : tag);
        onTracks();
    }, [ currentTag, fits, groups, onTracks, select ]);
    const onPickSecond = useCallback((tag: string) => {
        if (tag !== secondTag) selectSecond(pickTrack(secondGroups.get(tag) ?? [], fits)?.Index ?? TRACK_OFF);
        onTracks();
    }, [ fits, onTracks, secondGroups, secondTag, selectSecond ]);
    const onPickVersion = useCallback((index: number) => {
        select(index);
        onTracks();
    }, [ onTracks, select ]);
    const onGet = useCallback((tag: string) => {
        if (!api || !sourceId) return;
        void keepLanguage(tag);
        void startLanguageJob(api, sourceId, tag);
    }, [ api, sourceId ]);
    const onAgain = useCallback(() => {
        if (api && job) void startLanguageJob(api, job.sourceId, job.tag, true);
    }, [ api, job ]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            // A menu or dialog over the panel closes first
            if (e.key !== 'Escape' || (e.target instanceof Element && e.target.closest('.MuiModal-root'))) return;
            e.stopPropagation();
            // On a remote control this is Back, which goes one step
            if (layoutManager.tv && view !== 'tracks') onBack();
            else onClose();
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
    }, [ onBack, onClose, view ]);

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
        const field = view === 'tracks' && lastField.current && panel.current.querySelector<HTMLElement>(`[data-field=${lastField.current}]`);
        const chosen = panel.current.querySelector<HTMLElement>('[role=menuitemradio][aria-checked=true], [data-language][aria-pressed=true]');
        // The arrows of a remote control have to start somewhere
        const first = layoutManager.tv ? focusManager.getFocusableElements(panel.current.querySelector('.subtitlesPanel-content'), 1)[0] as HTMLElement | undefined : undefined;
        const target = field || (chosen ?? first ?? panel.current);
        target.focus({ preventScroll: true });
    }, [ hasState, view ]);

    if (!state) return null;

    const kind = getSubtitleKind(current);
    const versions = current ? groups.get(currentTag) ?? [] : [];
    const versionNames = nameVersions(versions, locale, translate);
    const currentVersion = versionNames[versions.findIndex(i => i.Index === state.index)];
    const currentFit = fits.get(state.index)?.State;
    const fitNote = currentFit && <Fit fit={currentFit} />;
    const hasVersions = versions.length > 1;
    const isShowingJob = view === 'language' && !!job && job.sourceId === state.sourceId;

    const getLanguageNote = () => {
        if (isLooking) return getJobText(job!);
        if (!current || hasVersions) return undefined;
        const { details } = describeTrack(current, locale, translate);
        return (details.length || currentFit) && <>{details.join(' · ')}{!!details.length && currentFit && ' · '}{fitNote}</>;
    };

    const wrongButton = (wrong.length > 0) && (
        <Button size='small' variant='text' color='inherit' onClick={onShowWrong} aria-expanded={isShowingWrong} sx={{ mx: 1, mb: 1, px: 1, minHeight: 44, fontSize: '0.9rem', textTransform: 'none', opacity: 0.75 }}>
            {isShowingWrong ? globalize.translate('SubtitlesHideWrong') : globalize.translate('SubtitlesShowWrong', `${wrong.length}`)}
        </Button>
    );

    const content = (
        <section ref={panel} tabIndex={-1} data-own-keys data-own-letters data-tv-card={layoutManager.tv || undefined} className={`subtitlesPanel subtitlesPanel-${view}`} aria-label={globalize.translate('Subtitles')}>
            <Stack direction='row' sx={{ alignItems: 'center', pl: view === 'tracks' ? 2 : 0.5, pr: 0.5, py: 0.5 }}>
                {view !== 'tracks' && <IconButton color='inherit' onClick={onBack} aria-label={globalize.translate('ButtonBack')} sx={{ width: 44, height: 44 }}><ArrowBack /></IconButton>}
                <Typography component='h2' sx={{ flexGrow: 1, fontWeight: 700 }}>{globalize.translate(TITLES[view])}</Typography>
                <IconButton color='inherit' onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>

            <Box className='subtitlesPanel-content'>
                {view === 'look' && <LookEditor kind={kind} />}
                {isShowingJob && <JobStatus job={job} isInPlayer onAgain={onAgain} onChooseOthers={onChooseOthers} />}
                {view === 'language' && !isShowingJob && (
                    <>
                        <FilmLanguages
                            here={here}
                            current={currentTag}
                            hasOff
                            onPickHere={onPickLanguage}
                            complete={complete}
                            onGet={onGet}
                            hasFocus={hasMouse()}
                            hint={globalize.translate(here.length > 8 ? 'SubtitlesLanguageKeptType' : 'SubtitlesLanguageKept')}
                        />
                        {wrongButton}
                    </>
                )}
                {view === 'second' && <FilmLanguages here={secondHere} current={secondTag} hasOff onPickHere={onPickSecond} hasFocus={hasMouse()} />}
                {view === 'version' && (
                    <>
                        <MenuList dense sx={{ px: 0.5, pt: 0 }}>
                            {versions.map((track, i) => (
                                <Version key={track.Index} index={track.Index ?? TRACK_OFF} title={versionNames[i]} fit={fits.get(track.Index ?? TRACK_OFF)?.State} isOn={track.Index === state.index} onSelect={onPickVersion} />
                            ))}
                        </MenuList>
                        {wrongButton}
                    </>
                )}
                {view === 'find' && <FindSubtitles sourceId={state.sourceId} onAdded={onAdded} />}
                {view === 'others' && <FindSubtitles sourceId={state.sourceId} language={language} onAdded={onAdded} />}
                {view === 'tracks' && (
                    <>
                        <Box sx={{ display: 'grid', gap: 0.75, px: 1, pt: 0.5, pb: 1 }}>
                            <Field name='language' label={translate('LabelLanguage')} value={current ? nameGroup(currentTag, versions) : translate('Off')} note={getLanguageNote()} onOpen={onOpen} />
                            {hasVersions && <Field name='version' label={translate('SubtitlesVersion')} value={currentVersion} note={fitNote} onOpen={onOpen} />}
                            {secondGroups.size > 0 && <Field name='second' label={translate('SubtitlesSecond')} value={secondTag === LANGUAGE_OFF ? translate('Off') : nameGroup(secondTag, secondGroups.get(secondTag))} onOpen={onOpen} />}
                        </Box>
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

/** Subtitles while watching: the language, their timing, how they look, and finding others. */
const SubtitlesPanel: FC = () => {
    const isOpen = useSyncExternalStore(subscribeToSubtitlesPanel, isSubtitlesPanelOpen);
    useFitWatcher();

    useEffect(() => () => setSubtitlesPanelOpen(false), []);

    return isOpen ? <OpenPanel /> : null;
};

export default SubtitlesPanel;
