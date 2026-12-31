import Stack from '@mui/material/Stack';
import React, { type FC, type KeyboardEvent, type PropsWithChildren, useRef } from 'react';
import { createPortal } from 'react-dom';

import layoutManager from 'components/layoutManager';

import { useCardPlace } from './useCardPlace';

/** Back on a remote control is the button of the card that means "not now". */
const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !layoutManager.tv || !(e.target instanceof Element)) return;
    e.target.closest('[data-tv-card]')?.querySelector<HTMLElement>('[data-tv-hide]')?.click();
};

/** Cards over the page, at the end of it, because an open window hides everything before it from screen readers. */
const CardStack: FC<PropsWithChildren<{ isAtTop?: boolean, isPatient?: boolean }>> = ({ isAtTop, isPatient, children }) => {
    const stack = useRef<HTMLDivElement>(null);
    const { keyboard, offset, isFieldBelow } = useCardPlace(stack);
    return createPortal(
        <Stack
            ref={stack}
            onKeyDown={onKeyDown}
            className='watchTogetherCards'
            spacing={1}
            sx={{
                position: 'fixed',
                // Never over the chat
                right: { xs: 'calc(12px + var(--chat-side, 0px))', sm: 'calc(24px + var(--chat-side, 0px))' },
                // Join must not be where Pause is, or the Join of another group
                ...(isAtTop || isFieldBelow ?
                    { top: `calc(${72 + offset}px + env(safe-area-inset-top) + var(--pf-waiting, 0px))` } :
                    { bottom: `calc(16px + max(env(safe-area-inset-bottom), var(--pf-bar, 0px), var(--chat-bottom, 0px), ${keyboard}px))` }),
                left: { xs: 12, sm: 'auto' },
                // Over an open window too, whoever is busy there still wants to know. What can wait stays below it.
                zIndex: isPatient ? 1150 : 1350,
                width: { sm: 380 },
                pointerEvents: 'none'
            }}
        >
            {children}
        </Stack>,
        document.body
    );
};

export default CardStack;
