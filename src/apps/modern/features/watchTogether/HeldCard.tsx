import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { heldStart } from './heldStart';
import type { QueuedItem } from './links/hooks';
import { watchTogether } from './watchTogether';

interface HeldCardProps {
    item: QueuedItem
    /** Not now, and no other card about it either. */
    onHide?: () => void
}

/** The film has begun while somebody was writing. Nothing covers what they wrote, and nobody waits for them. */
const HeldCard: FC<HeldCardProps> = ({ item, onHide }) => {
    const onOpen = useCallback(() => {
        watchTogether.closePanel();
        heldStart.openNow();
    }, []);
    const onNotNow = useCallback(() => {
        onHide?.();
        watchTogether.disconnect();
    }, [ onHide ]);
    const name = item.SeriesName ?? item.Name;

    return (
        <Paper data-own-keys data-tv-card elevation={8} role='status' className='watchTogetherCard' sx={{ px: 2, py: 1.5, borderRadius: 2, pointerEvents: 'auto' }}>
            <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{globalize.translate('WatchTogetherHasStarted', name || globalize.translate('WatchLinkUnknown'))}</Typography>
            <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('WatchTogetherWriteOn')}</Typography>
            <Stack direction='row' spacing={1} className='watchTogetherCard-actions' sx={{ mt: 1 }}>
                <Button variant='contained' onClick={onOpen} sx={{ flexGrow: 1, minHeight: 44 }}>{globalize.translate('WatchTogetherWatchNow')}</Button>
                <Button data-tv-hide color='inherit' onClick={onNotNow} sx={{ minHeight: 44 }}>{globalize.translate('WatchTogetherNotNow')}</Button>
            </Stack>
        </Paper>
    );
};

export default HeldCard;
