import React, { type FC, useCallback, useSyncExternalStore } from 'react';

import globalize from 'lib/globalize';

import { getChat, setChatPlace, subscribeToChat } from './chat';

/** Among the buttons of the player on a TV: opens the chat, with the code to write there with the phone. */
const TvWriteButton: FC = () => {
    const onClick = useCallback(() => setChatPlace('side', true), []);
    const { place } = useSyncExternalStore(subscribeToChat, getChat);
    // The code is there already
    if (place !== 'closed') return null;
    return <button type='button' className='reactionButton tvWriteButton' onClick={onClick}>{globalize.translate('TvWrite')}</button>;
};

export default TvWriteButton;
