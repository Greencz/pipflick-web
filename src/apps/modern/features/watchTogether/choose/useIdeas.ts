import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ItemFilter } from '@jellyfin/sdk/lib/generated-client/models/item-filter';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useItems, useLists } from 'apps/modern/features/social/api';
import type { SavedList } from 'apps/modern/features/social/types';
import { useApi } from 'hooks/useApi';

import type { WatchGroup } from '../types';
import { useWatchable } from './api';

const MAX_IDEAS = 12;
/** Some of them are not for everybody. */
const UNSEEN = 5 * MAX_IDEAS;

/** The server writes ids with and without dashes. */
const toKey = (id: string) => id.replace(/-/g, '').toLowerCase();

/** What is on a list shared with somebody in the group. That is what they saved it for. */
export const getSavedIds = (lists: SavedList[], group: WatchGroup, userId?: string) => {
    const others = new Set(group.Members.map(i => i.UserId).filter(id => id !== userId));
    return [ ...new Set(lists.filter(list => list.Members.some(i => others.has(i.UserId))).flatMap(list => list.ItemIds)) ];
};

/** Films this user did not see yet, the newest first. */
const useUnseenFilms = () => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'WatchTogether', 'Unseen', user?.Id ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getItems({
            userId: user!.Id,
            includeItemTypes: [ BaseItemKind.Movie ],
            filters: [ ItemFilter.IsUnplayed ],
            sortBy: [ ItemSortBy.DateCreated ],
            sortOrder: [ SortOrder.Descending ],
            recursive: true,
            limit: UNSEEN
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user
    });
};

/** Titles to suggest without typing: what the group saved together first, then something new. Only what everybody may watch. */
export const useIdeas = (group: WatchGroup, suggestedIds: string[]) => {
    const { user } = useApi();
    const { data: lists } = useLists();
    const savedIds = useMemo(() => lists && getSavedIds(lists, group, user?.Id).slice(0, 2 * MAX_IDEAS), [ lists, group, user?.Id ]);
    const { data: saved } = useItems(savedIds);
    const { data: unseen } = useUnseenFilms();
    const ids = useMemo(() => (unseen ? [ ...new Set([ ...(savedIds ?? []), ...unseen.map(i => i.Id!) ]) ] : []), [ savedIds, unseen ]);
    const { data: watchable, isError } = useWatchable(group.Id, ids);

    return useMemo(() => {
        // Nothing that disappears again a moment later
        if (!watchable && !isError) return { saved: [], unseen: [] };
        const allowed = watchable && new Set(watchable.map(toKey));
        const taken = new Set(suggestedIds);
        const pick = (items: BaseItemDto[] = []) => items.filter(item => {
            if (!item.Id || taken.has(item.Id) || allowed?.has(toKey(item.Id)) === false) return false;
            taken.add(item.Id);
            return true;
        });
        const fromLists = pick(saved).slice(0, MAX_IDEAS);
        return { saved: fromLists, unseen: pick(unseen).slice(0, Math.max(3, MAX_IDEAS - fromLists.length)) };
    }, [ isError, saved, suggestedIds, unseen, watchable ]);
};
