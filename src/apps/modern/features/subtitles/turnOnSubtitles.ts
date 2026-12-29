import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';

import { playbackManager } from 'components/playback/playbackmanager';
import { rememberTrack } from 'components/playback/trackChoice';
import { ServerConnections } from 'lib/jellyfin-apiclient';

import { announceNewSubtitles } from './newSubtitles';
import { addPlayerSubtitles } from './usePlayerSubtitles';

/** Whether this film is playing right now. */
export const isPlaying = (sourceId: string) => {
    const player = playbackManager.getCurrentPlayer();
    return !!player && playbackManager.currentMediaSource(player)?.Id === sourceId;
};

/** The next time the film starts, it starts with them. */
const chooseForLater = async (sourceId: string, index: number) => {
    const apiClient = ServerConnections.currentApiClient();
    if (!apiClient) return;
    const item = await apiClient.getItem(apiClient.getCurrentUserId(), sourceId);
    const source = (item.MediaSources as MediaSourceInfo[] | undefined)?.find(i => i.Id === sourceId);
    rememberTrack(source, 'Subtitle', index);
};

/** Turns on subtitles that were just downloaded, or chooses them for when the film starts. */
export const turnOnSubtitles = async (sourceId: string, index: number): Promise<'On' | 'Ready'> => {
    const isOn = isPlaying(sourceId);
    try {
        await (isOn ? addPlayerSubtitles(index) : chooseForLater(sourceId, index));
    } finally {
        announceNewSubtitles(sourceId);
    }
    return isOn ? 'On' : 'Ready';
};
