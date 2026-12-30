import Button from '@mui/material/Button';
import Fab from '@mui/material/Fab';
import Popover from '@mui/material/Popover';
import React, { type FC, type MouseEvent, useCallback, useState } from 'react';

import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

const LETTER_SIZE = 48;
const COLUMNS = 6;

interface LetterButtonProps {
    letters: string[]
    value?: string | null
    onChange: (value: string | null) => void
}

/** The letters of a phone: a strip along the edge is too small for a finger, so one button opens them in full size. */
const LetterButton: FC<LetterButtonProps> = ({ letters, value, onChange }) => {
    const [ anchor, setAnchor ] = useState<HTMLElement | null>(null);

    const onOpen = useCallback((e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget), []);
    const onClose = useCallback(() => setAnchor(null), []);
    useBackToClose(!!anchor, onClose);
    const onLetterClick = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        const letter = e.currentTarget.value;
        // The same letter again shows everything
        onChange(letter === value ? null : letter);
        setAnchor(null);
    }, [ onChange, value ]);

    const label = globalize.translate('LettersOpen');

    return (
        <>
            <Fab
                size='medium'
                color={value ? 'primary' : 'default'}
                onClick={onOpen}
                aria-label={value ? `${label}: ${value}` : label}
                aria-haspopup='true'
                sx={{
                    position: 'fixed',
                    insetInlineEnd: 12,
                    bottom: 'calc(12px + max(env(safe-area-inset-bottom), var(--pf-bar, 0px)))',
                    fontWeight: 700,
                    ...(!value && { bgcolor: 'background.paper', color: 'text.primary', '&:hover': { bgcolor: 'background.paper' } }),
                    textTransform: 'none'
                }}
            >
                {value ?? 'A–Z'}
            </Fab>
            <Popover
                open={!!anchor}
                anchorEl={anchor}
                onClose={onClose}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                slotProps={{ paper: { sx: { p: 1, display: 'grid', gridTemplateColumns: `repeat(${COLUMNS}, ${LETTER_SIZE}px)` } } }}
            >
                {letters.map(letter => (
                    <Button
                        key={letter}
                        value={letter}
                        onClick={onLetterClick}
                        color={letter === value ? 'primary' : 'inherit'}
                        variant={letter === value ? 'contained' : 'text'}
                        aria-pressed={letter === value}
                        sx={{ minWidth: LETTER_SIZE, height: LETTER_SIZE, fontSize: '1.05rem' }}
                    >
                        {letter}
                    </Button>
                ))}
            </Popover>
        </>
    );
};

export default LetterButton;
