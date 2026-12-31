import React, { type FC, useSyncExternalStore } from 'react';

import { useWatchGroups } from './api';
import { getChat, subscribeToChat } from './chat';
import { useWatchTogether } from './useWatchTogether';
import { getMemberColor } from './utils';

/** On a TV: what friends write, for a few seconds at the edge of the picture. The chat itself is one button away. */
const TvChatBubbles: FC = () => {
    const { connectedId } = useWatchTogether();
    const { data: groups } = useWatchGroups();
    const { fresh, place } = useSyncExternalStore(subscribeToChat, getChat);
    const group = groups?.find(i => i.Id === connectedId);
    if (!group || place !== 'closed') return null;
    return (
        <div className='tvBubbles' role='log'>
            {fresh.map(message => {
                const member = group.Members.find(i => i.UserId === message.UserId);
                return (
                    <div key={message.Id} className='tvBubble'>
                        <b style={member && { color: getMemberColor(member.Color) }}>{message.Name}</b> {message.Text}
                    </div>
                );
            })}
        </div>
    );
};

export default TvChatBubbles;
