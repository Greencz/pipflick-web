import React, { type FC } from 'react';
import { createPortal } from 'react-dom';

import layoutManager from 'components/layoutManager';

import { useElement } from '../PresenceBar';
import TvWriteButton from '../TvWriteButton';
import ReactionButtons from './ReactionButtons';
import ReactionChips from './ReactionChips';
import { useReactionGroup } from './useReactionGroup';

/** Reactions during a film: the buttons are among those of the player, what comes in stands small at the edge of the picture. */
const FilmReactions: FC = () => {
    const group = useReactionGroup();
    const place = useElement('.watchTogetherReactions');
    if (!group) return null;
    return (
        <>
            {place && createPortal(<><ReactionButtons />{layoutManager.tv && <TvWriteButton />}</>, place)}
            <ReactionChips group={group} className='reactionChips-film' />
        </>
    );
};

export default FilmReactions;
