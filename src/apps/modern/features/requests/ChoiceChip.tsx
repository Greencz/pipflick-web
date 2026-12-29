import Chip from '@mui/material/Chip';
import React, { type FC, useCallback } from 'react';

interface ChoiceChipProps {
    label: string
    /** Nothing stands for all of them. */
    value?: string
    isChosen: boolean
    onChoose: (value?: string) => void
}

/** One of several, big enough for a finger. */
const ChoiceChip: FC<ChoiceChipProps> = ({ label, value, isChosen, onChoose }) => {
    const onClick = useCallback(() => onChoose(value), [ onChoose, value ]);
    return (
        <Chip
            component='button'
            type='button'
            label={label}
            aria-pressed={isChosen}
            color={isChosen ? 'primary' : 'default'}
            onClick={onClick}
            sx={{ flexShrink: 0, height: 44, px: 0.75, borderRadius: 999, fontSize: '0.95rem' }}
        />
    );
};

export default ChoiceChip;
