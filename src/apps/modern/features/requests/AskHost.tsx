import React, { type FC, useSyncExternalStore } from 'react';

import AskDialog from './AskDialog';
import { closeAskDialog, getMediaToAsk, subscribeToAskDialog } from './askStore';

/** Lets pages that are not React ask for something. */
const AskHost: FC = () => {
    const media = useSyncExternalStore(subscribeToAskDialog, getMediaToAsk);
    return media && <AskDialog media={media} onClose={closeAskDialog} />;
};

export default AskHost;
