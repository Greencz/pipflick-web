import Box from '@mui/material/Box';
import React, { type FC } from 'react';

import { getMemberColor } from './utils';

interface PersonDotProps {
    name: string
    color?: number
    size?: number
    isDimmed?: boolean
}

/** A person as a circle in their colour with their first letter. */
const PersonDot: FC<PersonDotProps> = ({ name, color, size = 32, isDimmed }) => (
    <Box
        component='span'
        aria-hidden
        sx={{
            display: 'inline-grid',
            placeItems: 'center',
            flexShrink: 0,
            width: size,
            height: size,
            borderRadius: '50%',
            bgcolor: color === undefined ? 'rgba(255, 255, 255, 0.16)' : getMemberColor(color),
            color: color === undefined ? '#fff' : '#111',
            fontSize: size * 0.48,
            fontWeight: 700,
            opacity: isDimmed ? 0.45 : 1
        }}
    >
        {name.slice(0, 1).toUpperCase()}
    </Box>
);

export default PersonDot;
