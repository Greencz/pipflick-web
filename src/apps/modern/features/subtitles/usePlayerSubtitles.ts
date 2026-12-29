import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import { useCallback, useEffect, useState } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { watchSubtitleFits } from 'components/playback/subtitleFits';
import { MAX_TIMING, saveTiming } from 'components/playback/subtitleTimings';
import Events from 'utils/events';

import { subscribeToNewSubtitles } from './newSubtitles';

export const TRACK_OFF = -1;

const read = () => {
    const player = playbackManager.getCurrentPlayer();
    const source = player && playbackManager.currentMediaSource(player);
    if (!player || !source) return null;

    const index: number = playbackManager.getSubtitleStreamIndex(player) ?? TRACK_OFF;
    const current = playbackManager.getSubtitleStream(player, index);
    const hasSecond = index !== TRACK_OFF
        && playbackManager.playerHasSecondarySubtitleSupport(player)
        && playbackManager.trackHasSecondarySubtitleSupport(current, player);
    return {
        sourceId: source.Id as string,
        tracks: playbackManager.subtitleTracks(player) as MediaStream[],
        index,
        secondTracks: ((hasSecond ? playbackManager.secondarySubtitleTracks(player) : []) as MediaStream[]).filter(i => i.Index !== index),
        secondIndex: (playbackManager.getSecondarySubtitleStreamIndex(player) ?? TRACK_OFF) as number,
        /** Subtitles that are part of the picture cannot be moved. */
        canMove: playbackManager.supportSubtitleOffset(player) && playbackManager.canHandleOffsetOnCurrentSubtitle(player),
        // The player counts the other way round
        timing: Math.round(-1000 * (playbackManager.getPlayerSubtitleOffset(player) || 0))
    };
};

/** Moves the subtitles that are on, and remembers it. */
export const moveSubtitles = (milliseconds: number) => {
    const player = playbackManager.getCurrentPlayer();
    const state = read();
    if (!player || !state?.canMove) return null;
    const timing = Math.max(-MAX_TIMING, Math.min(MAX_TIMING, milliseconds));
    playbackManager.setSubtitleOffset(-timing / 1000, player);
    void saveTiming(state.sourceId, state.index, timing);
    return timing;
};

/** Makes the player read a track again. */
export const reloadSubtitles = (index: number) => {
    const player = playbackManager.getCurrentPlayer();
    if (playbackManager.getSubtitleStreamIndex(player) === index) playbackManager.setSubtitleStreamIndex(TRACK_OFF, player);
    playbackManager.setSubtitleStreamIndex(index, player);
};

/** Turns on a track that was just added to the film that is playing. */
export const addPlayerSubtitles = async (index: number) => {
    const player = playbackManager.getCurrentPlayer();
    const sourceId = playbackManager.currentMediaSource(player)?.Id;
    await playbackManager.refreshSubtitleTracks(player);
    // The film may have ended in the meantime
    if (!sourceId || playbackManager.currentMediaSource(player)?.Id !== sourceId) return;
    // The file may have replaced one that is already there, even the one that is on
    reloadSubtitles(index);
    watchSubtitleFits(sourceId);
};

/** The subtitles of the film that is playing. */
export const usePlayerSubtitles = () => {
    const [ state, setState ] = useState(read);
    const refresh = useCallback(() => setState(read()), []);

    useEffect(() => {
        const player = playbackManager.getCurrentPlayer();
        const events = [ 'mediastreamschange', 'subtitleoffsetchange', 'playbackstart' ];
        for (const i of events) Events.on(player, i, refresh);

        const unsubscribe = subscribeToNewSubtitles(refresh);

        // Somebody else may have added subtitles since the film started
        playbackManager.refreshSubtitleTracks(player).catch((err: unknown) => {
            console.error('[subtitles] could not look for new tracks', err);
        });
        return () => {
            unsubscribe();
            for (const i of events) Events.off(player, i, refresh);
        };
    }, [ refresh ]);

    const select = useCallback((index: number) => {
        playbackManager.setSubtitleStreamIndex(index, playbackManager.getCurrentPlayer());
        refresh();
    }, [ refresh ]);

    const selectSecond = useCallback((index: number) => {
        playbackManager.setSecondarySubtitleStreamIndex(index, playbackManager.getCurrentPlayer());
        refresh();
    }, [ refresh ]);

    const move = useCallback((milliseconds: number) => {
        const timing = moveSubtitles(milliseconds);
        // The player moves them a moment later
        if (timing !== null) setState(old => old && { ...old, timing });
    }, []);

    return { state, select, selectSecond, move };
};
