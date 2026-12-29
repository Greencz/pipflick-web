import type { Api } from '@jellyfin/sdk/lib/api';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';

import { fetchGroups } from '../api';
import { findEpisode } from '../nextEpisode';
import type { WatchItem } from '../types';
import { isOthersLive } from '../utils';
import { watchTogether } from '../watchTogether';
import { toLink } from './picks';
import type { WatchPick } from './types';

/** A series starts with the episode this user would see next. */
const getPlayable = async (api: Api, userId: string, pick: WatchPick): Promise<WatchItem> => {
    if (!pick.ItemId) return watchTogether.getLinkItem(toLink(pick));

    let { data: item } = await getLibraryApi(api).getItem({ userId, itemId: pick.ItemId });
    if (item.Type === 'Series') item = await findEpisode(api, userId, { seriesId: pick.ItemId });
    if (item.Type === 'Season') item = await findEpisode(api, userId, { seriesId: item.SeriesId!, seasonId: pick.ItemId });
    return { id: item.Id!, name: item.Name ?? '', serverId: item.ServerId ?? '', startPositionTicks: 0 };
};

/**
 * Plays it for the whole group. While they watch something else it comes next, so nobody loses their film.
 * Returns whether it has to wait.
 */
export const startPick = async (api: Api, userId: string, groupId: string, pick: WatchPick) => {
    const item = await getPlayable(api, userId, pick);
    // Two people can press at the same moment, and the second only has to come along
    const group = (await fetchGroups(api)).find(i => i.Id === groupId);
    const isConnected = watchTogether.getState().connectedId === groupId;
    if (!isConnected && !(group && isOthersLive(group, userId))) {
        await watchTogether.connect(groupId, item);
        return false;
    }

    if (!isConnected) await watchTogether.connect(groupId);
    if (item.link ? group?.IsLink && group.ItemName === item.name : group?.ItemId === item.id) return false;
    await watchTogether.addToQueue(item.link ? { link: item.link } : { id: item.id });
    return true;
};
