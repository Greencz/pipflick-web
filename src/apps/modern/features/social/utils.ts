import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import globalize from 'lib/globalize';

import { listNames } from '../watchTogether/utils';

import type { SaveableItem, SavedList } from './types';

const SAVEABLE_TYPES: (string | undefined)[] = [ 'Movie', 'Series', 'Season', 'Episode', 'Video', 'BoxSet' ];

/** Its own name, or "With Anna and Ben". */
export const getListName = (list: SavedList, userId?: string) => {
    if (list.Name) return list.Name;
    const others = list.Members.filter(i => i.UserId !== userId).map(i => i.Name);
    return others.length ? globalize.translate('ListWith', listNames(others)) : globalize.translate('ListMine');
};

/** What gets saved: an episode or a season stands for its whole series. */
export const getSaveableItem = (item: BaseItemDto): SaveableItem | null => {
    if (!item.Id || !SAVEABLE_TYPES.includes(item.Type)) return null;
    if ((item.Type === 'Episode' || item.Type === 'Season') && item.SeriesId) return { id: item.SeriesId, name: item.SeriesName || item.Name || '' };
    return { id: item.Id, name: item.Name || '' };
};
