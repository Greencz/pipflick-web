import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

/** The series or season somebody wants to take along. Its page is not React, so it has its own small store. */
let target: BaseItemDto | null = null;
const listeners = new Set<() => void>();

const set = (value: BaseItemDto | null) => {
    target = value;
    for (const listener of listeners) listener();
};

export const getDownloadTarget = () => target;

export const subscribeToDownloadDialog = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const openDownloadDialog = (item: BaseItemDto) => set(item);

export const closeDownloadDialog = () => set(null);
