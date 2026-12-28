import { useSyncExternalStore } from 'react';

import { watchTogether } from './watchTogether';

/** What this device is doing with its group. */
export const useWatchTogether = () => useSyncExternalStore(watchTogether.subscribe, watchTogether.getState);
