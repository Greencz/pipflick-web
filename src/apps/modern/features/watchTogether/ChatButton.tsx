import ChatBubbleOutline from '@mui/icons-material/ChatBubbleOutline';
import Badge from '@mui/material/Badge';
import IconButton from '@mui/material/IconButton';
import React, { type FC, type MouseEvent, useCallback, useSyncExternalStore } from 'react';

import globalize from 'lib/globalize';

import { getChat, setChatPlace, subscribeToChat } from './chat';
import { hasRoomForSide } from './chatPull';
import { useWatchTogether } from './useWatchTogether';

/** Opens the chat beside the film, or below it where there is no room. */
const ChatButton: FC = () => {
    const { connectedId } = useWatchTogether();
    const { place, unread } = useSyncExternalStore(subscribeToChat, getChat);
    const onClick = useCallback((e: MouseEvent<HTMLElement>) => {
        // Otherwise Space would press it again instead of pausing the film
        if (e.detail) e.currentTarget.blur();
        const openPlace = hasRoomForSide(window.innerWidth, window.innerHeight) ? 'side' : 'bottom';
        const isOpening = getChat().place === 'closed';
        setChatPlace(isOpening ? openPlace : 'closed', isOpening && !e.detail);
    }, []);

    if (!connectedId) return null;

    return (
        <IconButton color='inherit' onClick={onClick} aria-pressed={place !== 'closed'} aria-label={globalize.translate('WatchTogetherChat')} title={globalize.translate('WatchTogetherChat')} sx={{ width: 48, height: 48 }}>
            <Badge color='primary' variant='dot' invisible={!unread}><ChatBubbleOutline /></Badge>
        </IconButton>
    );
};

export default ChatButton;
