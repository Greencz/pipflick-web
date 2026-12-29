import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Close from '@mui/icons-material/Close';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import IconButton from '@mui/material/IconButton';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import PersonDot from '../PersonDot';
import type { WatchGroup } from '../types';
import { listNames } from '../utils';
import { Cover } from './IdeaTile';
import type { WatchSuggestion } from './types';

interface SuggestionRowProps {
    suggestion: WatchSuggestion
    group: WatchGroup
    item?: BaseItemDto
    userId?: string
    onVote: (id: string, isWanted: boolean) => void
    onTakeBack: (id: string) => void
}

/** A title with everybody who would watch it. The whole row is one big tick. */
const SuggestionRow: FC<SuggestionRowProps> = ({ suggestion, group, item, userId, onVote, onTakeBack }) => {
    const { Id: id, Pick: pick, SuggestedBy, VotedBy, CanWin, IsLeading } = suggestion;
    const isWanted = VotedBy.includes(userId ?? '');
    const isMine = SuggestedBy === userId;
    const onClick = useCallback(() => onVote(id, !isWanted), [ id, isWanted, onVote ]);
    const onTakeBackClick = useCallback(() => onTakeBack(id), [ id, onTakeBack ]);

    const voters = group.Members.filter(member => VotedBy.includes(member.UserId));
    const names = voters.map(member => (member.UserId === userId ? globalize.translate('WatchTogetherMe') : member.Name));
    const suggester = group.Members.find(member => member.UserId === SuggestedBy)?.Name;
    let about = isMine ? globalize.translate('ChooseByYou') : suggester && globalize.translate('ChooseBy', suggester);
    if (!CanWin) about = globalize.translate('ChooseCantWin');

    return (
        <li className={`suggestion${IsLeading ? ' suggestion-leads' : ''}${CanWin ? '' : ' suggestion-off'}`}>
            <button
                type='button'
                role='checkbox'
                aria-checked={isWanted}
                aria-disabled={!CanWin}
                className='suggestion-vote'
                onClick={CanWin ? onClick : undefined}
                aria-label={`${pick.Name}. ${names.length ? globalize.translate('ChooseVotes', listNames(names)) : globalize.translate('ChooseNoVotes')}`}
            >
                <Cover item={item} name={pick.Name} isLink={!!pick.Link} />
                <span className='suggestion-text'>
                    <span className='suggestion-name'>{pick.Name}</span>
                    {about && <span className='suggestion-about'>{about}</span>}
                    <span className='suggestion-people'>
                        {voters.map(member => <PersonDot key={member.UserId} name={member.Name} color={member.Color} size={24} />)}
                        {IsLeading && <span className='suggestion-badge'>{globalize.translate('ChooseLeads')}</span>}
                    </span>
                </span>
                {CanWin && (isWanted ? <CheckCircle className='suggestion-tick' /> : <RadioButtonUnchecked className='suggestion-tick' />)}
            </button>
            {isMine && (
                <IconButton onClick={onTakeBackClick} aria-label={globalize.translate('ChooseTakeBack', pick.Name)} title={globalize.translate('ChooseTakeBack', pick.Name)} sx={{ width: 44, height: 44, alignSelf: 'center' }}><Close /></IconButton>
            )}
        </li>
    );
};

export default SuggestionRow;
