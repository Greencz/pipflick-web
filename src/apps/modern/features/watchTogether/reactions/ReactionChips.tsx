import React, { type FC, useEffect, useSyncExternalStore } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import type { WatchGroup } from '../types';
import { getMemberColor } from '../utils';
import { clearReactions, getReactions, subscribeToReactions } from './reactions';
import { REACTIONS } from './types';

import './reactions.scss';

/** Who feels what, for a few seconds. Lets every click through. */
const ReactionChips: FC<{ group: WatchGroup, className: string }> = ({ group, className }) => {
    const { user } = useApi();
    const { shown } = useSyncExternalStore(subscribeToReactions, getReactions);
    useEffect(() => clearReactions, []);

    return (
        <div className={`reactionChips ${className}`} role='log' aria-label={globalize.translate('Reactions')}>
            {shown.map(({ userId, sent }) => {
                const member = group.Members.find(i => i.UserId === userId);
                return member && (
                    <div key={userId} className='reactionChip'>
                        <span className='reactionChip-name' style={{ color: getMemberColor(member.Color) }}>
                            {userId === user?.Id ? globalize.translate('WatchTogetherMe') : member.Name}
                        </span>
                        {sent.map(({ id, kind }) => <span key={id} className='reactionChip-emoji' role='img' aria-label={globalize.translate(`Reaction${kind}`)}>{REACTIONS[kind]}</span>)}
                    </div>
                );
            })}
        </div>
    );
};

export default ReactionChips;
