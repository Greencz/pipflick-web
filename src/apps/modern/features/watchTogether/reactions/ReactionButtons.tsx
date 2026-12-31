import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import React, { type FC, type MouseEvent, useCallback, useSyncExternalStore } from 'react';

import layoutManager from 'components/layoutManager';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { request } from '../api';
import { getReactions, sendReaction, setReactionsOn, subscribeToReactions } from './reactions';
import { REACTION_KINDS, type ReactionKind, REACTIONS } from './types';

import './reactions.scss';

/** The others are too many presses away. */
const TV_KINDS: ReactionKind[] = [ 'Laugh', 'Scared', 'Love' ];

/** After a click the keys belong to the film, or to whoever writes. Somebody who comes with the Tab key keeps the button. */
const keepFocus = (e: MouseEvent) => {
    e.preventDefault();
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused.closest('.reactionButtons')) focused.blur();
};

const ReactionButton: FC<{ kind: ReactionKind, isResting: boolean, onSend: (kind: ReactionKind) => void }> = ({ kind, isResting, onSend }) => {
    const onClick = useCallback(() => onSend(kind), [ kind, onSend ]);
    const label = globalize.translate(`Reaction${kind}`);
    return (
        <button type='button' className='reactionButton' aria-disabled={isResting} aria-label={label} title={label} onMouseDown={keepFocus} onClick={onClick}>
            <span aria-hidden>{REACTIONS[kind]}</span>
        </button>
    );
};

/** One press and everybody who is watching sees it. */
const ReactionButtons: FC = () => {
    const { api } = useApi();
    const { isOn, isResting } = useSyncExternalStore(subscribeToReactions, getReactions);
    const onSend = useCallback((kind: ReactionKind) => {
        if (!api) return;
        sendReaction(kind, () => request<void>(api, 'POST', 'Reactions', { Reaction: kind })).catch((err: unknown) => {
            console.error('[WatchTogether] could not send a reaction', err);
            toast(globalize.translate('WatchTogetherFailed'));
        });
    }, [ api ]);
    const onToggle = useCallback(() => setReactionsOn(!getReactions().isOn), []);
    const toggleLabel = globalize.translate('ReactionsShow');

    return (
        // The space bar would stop the film for everybody
        <div className='reactionButtons' role='group' aria-label={globalize.translate('Reactions')} data-own-keys>
            {isOn && (layoutManager.tv ? TV_KINDS : REACTION_KINDS).map(kind => <ReactionButton key={kind} kind={kind} isResting={isResting} onSend={onSend} />)}
            <button type='button' className='reactionButton reactionButton-toggle' aria-pressed={isOn} aria-label={toggleLabel} title={toggleLabel} onMouseDown={keepFocus} onClick={onToggle}>
                {isOn ? <Visibility /> : <VisibilityOff />}
            </button>
        </div>
    );
};

export default ReactionButtons;
