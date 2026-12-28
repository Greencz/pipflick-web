import type { SaveableItem } from './types';

/** Asks where to save something. The pages of films are not React, so it has its own small store. */
let item: SaveableItem | null = null;
const listeners = new Set<() => void>();

const set = (value: SaveableItem | null) => {
    item = value;
    for (const listener of listeners) listener();
};

export const getItemToSave = () => item;

export const subscribeToSaveDialog = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

export const openSaveDialog = (value: SaveableItem) => set(value);

export const closeSaveDialog = () => set(null);
