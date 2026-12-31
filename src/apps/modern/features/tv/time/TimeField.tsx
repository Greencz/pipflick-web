import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import type { SxProps, Theme } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback } from 'react';

import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';

import { moveTime } from './moveTime';

const STEP = 15;
const BUTTON = { width: 52, height: 52, border: '2px solid', borderColor: 'divider' } as const;

interface TimeFieldProps {
    label: string
    /** "20:00" */
    value: string
    onChange: (value: string) => void
    sx?: SxProps<Theme>
}

/** A time of the day. A remote control has no digits to type it with, so there it is moved by a quarter of an hour. */
const TimeField: FC<TimeFieldProps> = ({ label, value, onChange, sx }) => {
    const onInput = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value), [ onChange ]);
    const onEarlier = useCallback(() => onChange(moveTime(value, -STEP)), [ onChange, value ]);
    const onLater = useCallback(() => onChange(moveTime(value, STEP)), [ onChange, value ]);

    if (!layoutManager.tv) {
        return <TextField type='time' label={label} value={value} onChange={onInput} slotProps={{ inputLabel: { shrink: true } }} sx={sx} />;
    }
    return (
        <Stack role='group' aria-label={label} direction='row' sx={{ alignItems: 'center' }}>
            <Typography sx={{ minWidth: '4em', mr: 1, color: 'text.secondary' }}>{label}</Typography>
            <IconButton onClick={onEarlier} aria-label={`${label}: ${globalize.translate('TvTimeEarlier')}`} sx={BUTTON}><Remove /></IconButton>
            <Typography role='status' sx={{ minWidth: '4em', textAlign: 'center', fontSize: '1.4rem', fontWeight: 700 }}>{value}</Typography>
            <IconButton onClick={onLater} aria-label={`${label}: ${globalize.translate('TvTimeLater')}`} sx={BUTTON}><Add /></IconButton>
        </Stack>
    );
};

export default TimeField;
