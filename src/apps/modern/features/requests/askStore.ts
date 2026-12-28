import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import type { MediaTitle } from './types';

/** What somebody is about to ask for. The pages of films are not React, so this is its own small store. */
let media: MediaTitle | null = null;
const listeners = new Set<() => void>();

const set = (value: MediaTitle | null) => {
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

export const openAskDialog = (value: MediaTitle) => set(value);

export const closeAskDialog = () => set(null);

/** A series in the library as something to ask more seasons of, or null when nobody knows its number. */
export const getAskableSeries = (item: BaseItemDto): MediaTitle | null => {
    const id = Number(item.ProviderIds?.Tvdb);
    return item.Type === 'Series' && id > 0 ? { Kind: 'Series', ExternalId: id, Title: item.Name || '', Year: item.ProductionYear, Overview: item.Overview } : null;
};
