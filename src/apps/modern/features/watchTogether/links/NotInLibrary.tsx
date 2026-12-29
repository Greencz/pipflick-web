import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useState } from 'react';

import { useMediaSearch, useRequests } from 'apps/modern/features/requests/api';
import { openAskDialog } from 'apps/modern/features/requests/askStore';
import type { FoundMedia } from 'apps/modern/features/requests/types';
import { getFoundText } from 'apps/modern/features/requests/utils';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

const MAX_FOUND = 4;
/** Somebody who still types is not looking for half a name. */
const PAUSE = 600;

const Found: FC<{ media: FoundMedia, label: string }> = ({ media, label }) => {
    const onClick = useCallback(() => openAskDialog(media), [ media ]);
    const state = getFoundText(media);
    const year = [ media.Year, globalize.translate(media.Kind === 'Movie' ? 'RequestFilm' : 'RequestSeries') ].filter(Boolean).join(', ');
    return (
        <Stack component='li' direction='row' spacing={1} sx={{ alignItems: 'center', py: 0.75 }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{media.Title}</Typography>
                <Typography variant='body2' sx={{ color: 'text.secondary' }}>{state ? `${year}. ${state}` : year}</Typography>
            </Box>
            <Button variant='outlined' onClick={onClick} aria-label={`${label}: ${media.Title}`} sx={{ flexShrink: 0, minHeight: 44 }}>{label}</Button>
        </Stack>
    );
};

/** Says that nothing here has this name, and offers to get it where the server can. */
const NotInLibrary: FC<{ name: string }> = ({ name }) => {
    const { user } = useApi();
    const [ term, setTerm ] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => setTerm(name), PAUSE);
        return () => clearTimeout(timer);
    }, [ name ]);
    const { data: requests } = useRequests();
    const canAsk = !!requests?.IsAvailable;
    const { data } = useMediaSearch(canAsk ? term : '');
    const hasToWait = !!requests?.NeedsApproval && !user?.Policy?.IsAdministrator;
    const found = canAsk && term === name ? data?.Items.slice(0, MAX_FOUND) ?? [] : [];

    return (
        <Box>
            <Typography role='status' sx={{ overflowWrap: 'anywhere' }}>
                {globalize.translate('WatchLinkNoFilm', name)}
                {found.length > 0 && ` ${globalize.translate('WatchLinkAskForIt')}`}
            </Typography>
            {found.length > 0 && (
                <Box component='ul' sx={{ m: 0, mt: 1, p: 0, listStyle: 'none' }}>
                    {found.map(media => (
                        <Found key={`${media.Kind}${media.ExternalId}`} media={media} label={globalize.translate(hasToWait ? 'RequestAsk' : 'RequestGet')} />
                    ))}
                </Box>
            )}
        </Box>
    );
};

export default NotInLibrary;
