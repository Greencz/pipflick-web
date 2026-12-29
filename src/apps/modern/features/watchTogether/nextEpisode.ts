import type { Api } from '@jellyfin/sdk/lib/api';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { getShowApi } from '@jellyfin/sdk/lib/utils/api/show-api';

import { LinkError } from './links/types';

/** The one that follows on the last of a series in a queue. Nothing of it in there says nothing. */
export const findFollowing = <T extends Pick<BaseItemDto, 'Id'>>(episodes: T[], queue: string[]) => {
    const last = episodes.map(episode => queue.includes(episode.Id!)).lastIndexOf(true);
    return { isInQueue: last >= 0, episode: last >= 0 ? episodes[last + 1] : undefined };
};

/** A series goes on with the episode this user would see next, or after what the group has of it already. */
export const findEpisode = async (api: Api, userId: string, { seriesId, seasonId }: { seriesId: string, seasonId?: string }, queue: string[] = []) => {
    const shows = getShowApi(api);
    if (queue.length) {
        const all = (await shows.getEpisodes({ userId, seriesId, seasonId, isMissing: false })).data.Items ?? [];
        const { isInQueue, episode } = findFollowing(all, queue);
        if (episode) return episode;
        if (isInQueue) throw new LinkError('NoMoreEpisodes');
    }
    const next = seasonId ? undefined : (await shows.getNextUp({ userId, seriesId, limit: 1 })).data.Items?.[0];
    const first = next ?? (await shows.getEpisodes({ userId, seriesId, seasonId, isMissing: false, limit: 1 })).data.Items?.[0];
    if (!first) throw new LinkError('NoMoreEpisodes');
    return first;
};
