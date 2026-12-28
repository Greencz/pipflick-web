import { useEffect } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { getSubtitleFits, subscribeToSubtitleFits, type SubtitleFitState, unwatchSubtitleFits, watchSubtitleFits } from 'components/playback/subtitleFits';
import { reloadTimings } from 'components/playback/subtitleTimings';
import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import { showSubtitlesDoNotFit } from 'plugins/htmlVideoPlayer/subtitleNotice';
import Events from 'utils/events';

import { isSubtitlesPanelOpen, setSubtitlesPanelOpen } from './panel';
import { reloadSubtitles } from './usePlayerSubtitles';

/** The player first says that the subtitles are loading, and takes that away when they are there. */
const NOTICE_DELAY = 3000;

/** Follows whether the subtitles that are on fit the film, and does something about it when they don't. */
export const useFitWatcher = () => {
    useEffect(() => {
        let seen: { track: string, state: SubtitleFitState } | undefined;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const getCurrent = () => {
            const current = playbackManager.getCurrentPlayer();
            const sourceId: string | undefined = current && playbackManager.currentMediaSource(current)?.Id;
            const index: number = current && playbackManager.getSubtitleStreamIndex(current);
            return { sourceId, index, track: `${sourceId} ${index}`, state: getSubtitleFits().get(index)?.State };
        };

        const onChange = () => {
            const { sourceId, index, track, state } = getCurrent();
            if (!sourceId || !state) return;

            const before = seen?.track === track ? seen.state : undefined;
            seen = { track, state };
            if (before === state) return;

            if (state === 'Corrected' && before === 'Checking') {
                // What is on the screen is still the version from before
                reloadTimings(sourceId);
                reloadSubtitles(index);
                toast(globalize.translate('SubtitlesMoved'));
            } else if (state === 'DoesNotFit') {
                clearTimeout(timer);
                timer = setTimeout(() => {
                    const now = getCurrent();
                    if (now.track !== track || now.state !== state || isSubtitlesPanelOpen()) return;
                    showSubtitlesDoNotFit(() => setSubtitlesPanelOpen(true));
                }, NOTICE_DELAY);
            }
        };

        const onTracks = () => {
            const player = playbackManager.getCurrentPlayer();
            const source = player && playbackManager.currentMediaSource(player);
            if (source?.Id && !source.LiveStreamId) watchSubtitleFits(source.Id);
            else unwatchSubtitleFits();
        };

        let player = playbackManager.getCurrentPlayer();
        const listen = () => {
            Events.off(player, 'mediastreamschange', onTracks);
            player = playbackManager.getCurrentPlayer();
            Events.on(player, 'mediastreamschange', onTracks);
            onTracks();
        };

        const unsubscribe = subscribeToSubtitleFits(onChange);
        Events.on(playbackManager, 'playbackstart', listen);
        if (player) listen();
        return () => {
            unsubscribe();
            clearTimeout(timer);
            Events.off(playbackManager, 'playbackstart', listen);
            if (player) Events.off(player, 'mediastreamschange', onTracks);
            unwatchSubtitleFits();
        };
    }, []);
};
