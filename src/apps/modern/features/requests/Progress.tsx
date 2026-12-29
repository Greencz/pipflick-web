import LinearProgress from '@mui/material/LinearProgress';
import React, { type FC } from 'react';

interface ProgressProps {
    /** From 0 to 100. */
    value: number
    /** What it is about. */
    title: string
}

/** How much of something is downloaded. */
const Progress: FC<ProgressProps> = ({ value, title }) => (
    <LinearProgress variant='determinate' value={value} aria-label={title} sx={{ height: 8, borderRadius: 1, bgcolor: 'rgba(255, 255, 255, .16)' }} />
);

export default Progress;
