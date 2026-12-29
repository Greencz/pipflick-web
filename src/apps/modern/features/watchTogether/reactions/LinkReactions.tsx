import React, { type FC, useSyncExternalStore } from 'react';

import ReactionButtons from './ReactionButtons';
import ReactionChips from './ReactionChips';
import { getReactions, subscribeToReactions } from './reactions';
import { useReactionGroup } from './useReactionGroup';

/** Reactions to a video from the internet. Nothing may lie on its player, so what comes in has a line of its own below it. */
const LinkReactions: FC = () => {
    const group = useReactionGroup();
    const { isOn } = useSyncExternalStore(subscribeToReactions, getReactions);
    if (!group) return null;
    return (
        <div className='linkReactions'>
            <ReactionButtons />
            {isOn && <ReactionChips group={group} className='reactionChips-line' />}
        </div>
    );
};

export default LinkReactions;
