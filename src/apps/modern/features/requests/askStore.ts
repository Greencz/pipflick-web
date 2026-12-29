import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import type { FoundMedia, MediaTitle } from './types';

type Media = MediaTitle & Partial<FoundMedia> & {
    /** Goes straight to the qualities of a film that is here. */
    isChoosing?: boolean
};

/** What somebody is about to ask for. The pages of films are not React, so this is its own small store. */
let media: Media | null = null;
const listeners = new Set<() => void>();

const set = (value: Media | null) => {
    media = value;
    for (const listener of listeners) listener();
};

export const getMediaToAsk = () => media;

export const subscribeToAskDialog = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const openAskDialog = (value: Media) => set(value);

export const closeAskDialog = () => set(null);

/** A series in the library as something to ask more seasons of, or null when nobody knows its number. */
export const getAskableSeries = (item: BaseItemDto): MediaTitle | null => {
    const id = Number(item.ProviderIds?.Tvdb);
    return item.Type === 'Series' && id > 0 ? { Kind: 'Series', ExternalId: id, Title: item.Name || '', Year: item.ProductionYear, Overview: item.Overview } : null;
};

/** A film in the library as something to get in another quality, or null when nobody knows its number. */
export const getAskableFilm = (item: BaseItemDto): Media | null => {
    const id = Number(item.ProviderIds?.Tmdb);
    const minutes = item.RunTimeTicks ? Math.round(item.RunTimeTicks / 6e8) : undefined;
    return item.Type === 'Movie' && id > 0 ? { Kind: 'Movie', ExternalId: id, Title: item.Name || '', Year: item.ProductionYear, Overview: item.Overview, ItemId: item.Id, Minutes: minutes, isChoosing: true } : null;
};
