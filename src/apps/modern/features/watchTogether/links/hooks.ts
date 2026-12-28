import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { pluginManager } from 'components/pluginManager';
import { PluginType } from 'constants/pluginType';
import Events from 'utils/events';

import { linkStage } from './linkStage';

/** Something in the queue of the group. */
export interface QueuedItem extends BaseItemDto {
    IsLink?: boolean
    AddedBy?: string | null
}

interface SharedQueue {
    items: QueuedItem[]
    /** The place of what is playing. */
    current: number
}

const NOTHING: SharedQueue = { items: [], current: -1 };

export const getSyncPlayManager = () => pluginManager.firstOfType(PluginType.SyncPlay)?.instance?.Manager;

export const useLinkStage = () => useSyncExternalStore(linkStage.subscribe, linkStage.getState);

/** What the group watches now and next. */
export const useSharedQueue = () => {
    const [ queue, setQueue ] = useState(NOTHING);
    useEffect(() => {
        const manager = getSyncPlayManager();
        if (!manager) return;
        const update = () => {
            const core = manager.getQueueCore();
            setQueue({ items: core.getSharedQueue(), current: core.getCurrentPlaylistIndex() });
        };
        const onEnabled = () => setTimeout(update);
        update();
        Events.on(manager, 'queuechange', update);
        Events.on(manager, 'enabled', onEnabled);
        return () => {
            Events.off(manager, 'queuechange', update);
            Events.off(manager, 'enabled', onEnabled);
        };
    }, []);
    return queue;
};

/** The time of the picture and whether the group is playing, looked up often enough for a clock. */
export const useStageTime = () => {
    const [ time, setTime ] = useState({ positionMs: 0, durationMs: 0, isPlaying: false, isRunning: false });
    useEffect(() => {
        const update = () => setTime(old => {
            const picture = linkStage.getPicture();
            const now = {
                positionMs: Math.round(picture?.positionMs ?? 0),
                durationMs: Math.round(linkStage.getDuration()),
                isPlaying: !!getSyncPlayManager()?.isPlaying(),
                // While the group waits for somebody it is stopped on every device
                isRunning: !!picture?.isPlaying
            };
            const isSame = old.positionMs === now.positionMs && old.durationMs === now.durationMs && old.isPlaying === now.isPlaying
                && old.isRunning === now.isRunning;
            return isSame ? old : now;
        });
        const timer = setInterval(update, 250);
        return () => clearInterval(timer);
    }, []);
    return time;
};
