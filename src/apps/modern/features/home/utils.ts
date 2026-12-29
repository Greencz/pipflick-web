import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import type { SavedList } from '../social/types';
import type { WatchGroup } from '../watchTogether/types';
import { isOthersLive } from '../watchTogether/utils';

const MAX_GROUPS = 4;
const MAX_LISTS = 3;

/** Groups with something to go on with or to vote about, those where somebody is watching right now first. */
export const getHomeGroups = (groups: WatchGroup[], userId?: string) => (
    groups
        .filter(group => group.IsJoined && (group.ItemId || group.SuggestionCount) && group.Members.length > 1)
        .sort((a, b) => Number(isOthersLive(b, userId)) - Number(isOthersLive(a, userId)))
        .slice(0, MAX_GROUPS)
);

/** Lists filled together with somebody that have something to pick from. */
export const getHomeLists = (lists: SavedList[]) => (
    lists.filter(list => list.Members.length > 1 && list.ItemIds.length).slice(0, MAX_LISTS)
);

/** What was started, then the next episodes of the series that are not among it already. */
export const mergeContinueWatching = (started: BaseItemDto[], nextUp: BaseItemDto[]) => {
    const series = new Set(started.map(item => item.SeriesId).filter(Boolean));
    const ids = new Set(started.map(item => item.Id));
    return [ ...started, ...nextUp.filter(item => !ids.has(item.Id) && !(item.SeriesId && series.has(item.SeriesId))) ];
};
