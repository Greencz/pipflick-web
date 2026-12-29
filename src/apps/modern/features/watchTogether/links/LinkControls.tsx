import Forward10 from '@mui/icons-material/Forward10';
import Fullscreen from '@mui/icons-material/Fullscreen';
import FullscreenExit from '@mui/icons-material/FullscreenExit';
import Pause from '@mui/icons-material/Pause';
import PlayArrow from '@mui/icons-material/PlayArrow';
import QueuePlayNext from '@mui/icons-material/QueuePlayNext';
import Replay10 from '@mui/icons-material/Replay10';
import SkipNext from '@mui/icons-material/SkipNext';
import VolumeOff from '@mui/icons-material/VolumeOff';
import VolumeUp from '@mui/icons-material/VolumeUp';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import React, { type FC, useCallback, useEffect, useState } from 'react';
import screenfull from 'screenfull';

import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';
import { hasOwnKeys } from 'scripts/keyboardNavigation';

import { getMemberColor, type Person } from '../utils';
import { getSyncPlayManager, useLinkStage, useSharedQueue, useStageTime } from './hooks';
import { linkStage } from './linkStage';

const TICKS_PER_MS = 10000;
const STEP = 10000;
const BUTTON = { width: 48, height: 48 };

const seekTo = (ms: number) => getSyncPlayManager()?.getController().seek(Math.round(Math.max(ms, 0) * TICKS_PER_MS));
const playPause = () => getSyncPlayManager()?.getController().playPause();
const back = () => seekTo(linkStage.getTime() - STEP);
const forward = () => seekTo(linkStage.getTime() + STEP);
const next = () => getSyncPlayManager()?.getController().nextItem();
const formatTime = (ms: number) => datetime.getDisplayRunningTime(ms * TICKS_PER_MS);

/** A film is wider than high, so a phone turns. Computers and some browsers don't know how, and the app does it by itself. */
const turn = () => {
    // eslint-disable-next-line compat/compat -- where it is missing, nothing turns
    const orientation = window.screen.orientation as { lock?: (to: string) => Promise<void> } | undefined;
    if (screenfull.isFullscreen) orientation?.lock?.('landscape').catch(() => { /* it stays as it is */ });
};

const toggleFullscreen = () => {
    screenfull.toggle().then(turn).catch(() => { /* the browser said no */ });
};

const useFullscreen = () => {
    const [ isFull, setIsFull ] = useState(screenfull.isFullscreen);
    useEffect(() => {
        if (!screenfull.isEnabled) return;
        const update = () => setIsFull(screenfull.isFullscreen);
        screenfull.on('change', update);
        return () => screenfull.off('change', update);
    }, []);
    return isFull;
};

const toggleMute = () => {
    const { volume, isMuted } = linkStage.getState();
    linkStage.setVolume(volume || 0.5, !isMuted);
};

const KEYS: Record<string, () => void> = {
    ' ': playPause, k: playPause, m: toggleMute, ArrowLeft: back, j: back, ArrowRight: forward, l: forward, f: toggleFullscreen
};

const isArrow = (key: string) => key.startsWith('Arrow');

/** The keys of the film player, unless they belong to something else. */
const useKeys = () => {
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const action = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
            if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.target instanceof Element) {
                // The arrows move a slider
                if (hasOwnKeys(e.target) || (isArrow(e.key) && e.target.closest('input'))) return;
                // Only Space means something to a button, and only to one that people can see
                if (e.key === ' ' && e.target.closest('button, a')?.closest('.linkPage')) return;
            }
            e.preventDefault();
            action();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);
};

interface LinkControlsProps {
    people: Person[]
    isQueueOpen: boolean
    onQueue: () => void
}

/** Below the picture and never on top of it. What they do counts for everybody in the group. */
const LinkControls: FC<LinkControlsProps> = ({ people, isQueueOpen, onQueue }) => {
    const { volume, isMuted, isEmbedded } = useLinkStage();
    const { positionMs, durationMs, isPlaying } = useStageTime();
    const { items, current } = useSharedQueue();
    const [ dragged, setDragged ] = useState<number>();
    const isFull = useFullscreen();
    useKeys();

    const onDrag = useCallback((_e: unknown, value: number | number[]) => setDragged(value as number), []);
    const onDrop = useCallback((_e: unknown, value: number | number[]) => {
        setDragged(undefined);
        seekTo(value as number);
    }, []);
    const onVolume = useCallback((_e: unknown, value: number | number[]) => linkStage.setVolume((value as number) / 100, value === 0), []);
    const shown = Math.min(dragged ?? positionMs, durationMs);
    const playLabel = globalize.translate(isPlaying ? 'ButtonPause' : 'Play');
    const fullLabel = globalize.translate(isFull ? 'ExitFullscreen' : 'Fullscreen');

    return (
        <Box data-watch-together='controls' data-embedded={isEmbedded || undefined} sx={{ px: 1.5 }}>
            <Stack direction='row' spacing={2} sx={{ alignItems: 'center' }}>
                <Box component='span' sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatTime(shown)}</Box>
                <Box dir='ltr' sx={{ position: 'relative', flexGrow: 1 }}>
                    <Slider
                        size='small'
                        min={0}
                        max={Math.max(durationMs, 1)}
                        step={1000}
                        value={shown}
                        disabled={!durationMs}
                        onChange={onDrag}
                        onChangeCommitted={onDrop}
                        getAriaValueText={formatTime}
                        aria-label={globalize.translate('WatchLinkPosition')}
                        sx={{ display: 'block' }}
                    />
                    {people.filter(person => !person.isMe).map(person => (
                        <Box
                            key={person.key}
                            aria-hidden
                            sx={{ position: 'absolute', top: 'calc(50% - 6px)', left: `${person.progress * 100}%`, width: 4, height: 12, ml: '-2px', borderRadius: 1, bgcolor: getMemberColor(person.color), pointerEvents: 'none' }}
                        />
                    ))}
                </Box>
                <Box component='span' sx={{ fontVariantNumeric: 'tabular-nums' }}>{durationMs ? formatTime(durationMs) : '–:––'}</Box>
            </Stack>
            <Stack direction='row' sx={{ alignItems: 'center' }}>
                <IconButton color='inherit' onClick={back} aria-label={globalize.translate('Rewind')} title={globalize.translate('Rewind')} sx={BUTTON}><Replay10 /></IconButton>
                <IconButton color='inherit' onClick={playPause} aria-label={playLabel} title={playLabel} sx={{ ...BUTTON, '& svg': { fontSize: 36 } }}>{isPlaying ? <Pause /> : <PlayArrow />}</IconButton>
                <IconButton color='inherit' onClick={forward} aria-label={globalize.translate('FastForward')} title={globalize.translate('FastForward')} sx={BUTTON}><Forward10 /></IconButton>
                <IconButton color='inherit' onClick={next} disabled={current >= items.length - 1} aria-label={globalize.translate('NextTrack')} title={globalize.translate('NextTrack')} sx={BUTTON}><SkipNext /></IconButton>
                <IconButton color='inherit' onClick={toggleMute} aria-label={globalize.translate(isMuted ? 'Unmute' : 'Mute')} title={globalize.translate(isMuted ? 'Unmute' : 'Mute')} sx={BUTTON}>{isMuted ? <VolumeOff /> : <VolumeUp />}</IconButton>
                <Slider
                    size='small'
                    value={isMuted ? 0 : Math.round(volume * 100)}
                    onChange={onVolume}
                    aria-label={globalize.translate('WatchLinkVolume')}
                    sx={{ display: { xs: 'none', sm: 'block' }, width: 100, mx: 1 }}
                />
                <Box sx={{ flexGrow: 1 }} />
                <IconButton className='linkPage-queueButton' color='inherit' onClick={onQueue} aria-pressed={isQueueOpen} aria-label={globalize.translate('WatchLinkUpNext')} title={globalize.translate('WatchLinkUpNext')} sx={BUTTON}><QueuePlayNext /></IconButton>
                {screenfull.isEnabled && (
                    <IconButton color='inherit' onClick={toggleFullscreen} aria-label={fullLabel} title={fullLabel} sx={BUTTON}>{isFull ? <FullscreenExit /> : <Fullscreen />}</IconButton>
                )}
            </Stack>
        </Box>
    );
};

export default LinkControls;
