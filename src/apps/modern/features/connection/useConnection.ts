import { useSyncExternalStore } from 'react';

import { isConnectionLost, listenToConnection } from './connection';

export const useIsConnectionLost = () => useSyncExternalStore(listenToConnection, isConnectionLost);
