import OpenInNew from '@mui/icons-material/OpenInNew';
import PlayCircle from '@mui/icons-material/PlayCircleOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { formatMinutes } from '../statistics/utils';

import { useAbout } from './api';
import { getFilmLanguageName } from './discoverFilters';
import Rating from './Rating';
import type { MediaAbout, MediaKind } from './types';

/** Only asks YouTube for anything once somebody wants to see it. */
const Trailer: FC<{ id: string, title: string }> = ({ id, title }) => {
    const [ isOpen, setIsOpen ] = useState(false);
    const onOpen = useCallback(() => setIsOpen(true), []);
    if (!isOpen) {
        return <Button variant='outlined' color='inherit' startIcon={<PlayCircle />} onClick={onOpen} sx={{ minHeight: 44, mt: 1.5, borderColor: 'rgba(255, 255, 255, .28)' }}>{globalize.translate('AboutTrailer')}</Button>;
    }

    return (
        <Box sx={{ mt: 1.5 }}>
            <Box
                component='iframe'
                src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
                title={globalize.translate('AboutTrailerOf', title)}
                allow='autoplay; encrypted-media; fullscreen; picture-in-picture'
                referrerPolicy='strict-origin-when-cross-origin'
                sx={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '16 / 9', '@supports not (aspect-ratio: 1)': { height: '19em' }, border: 0, borderRadius: 2, bgcolor: '#000' }}
            />
            <Link href={`https://www.youtube.com/watch?v=${id}`} target='_blank' rel='noopener noreferrer' color='inherit' sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, minHeight: 44 }}>
                {globalize.translate('AboutTrailerElsewhere')}<OpenInNew fontSize='small' />
            </Link>
        </Box>
    );
};

/** "Drama, Comedy · French · 45 min an episode". The length of a film stands at its title. */
const getFacts = ({ Genres, OriginalLanguage, Minutes }: MediaAbout, kind: MediaKind) => [
    Genres.join(', '),
    OriginalLanguage ? getFilmLanguageName(OriginalLanguage) : '',
    kind === 'Series' && Minutes ? globalize.translate('AboutEpisodeLength', formatMinutes(Minutes)) : ''
].filter(Boolean).join(' · ');

/** What helps to decide: what others think of it, who plays in it and the trailer. */
const AboutMedia: FC<{ kind: MediaKind, externalId: number, title: string }> = ({ kind, externalId, title }) => {
    const { data: about, isLoading } = useAbout(kind, externalId);
    if (isLoading) return <Skeleton variant='rounded' height={132} sx={{ mb: 2 }} aria-label={globalize.translate('AboutLoading')} />;
    // Everything else works without it
    if (!about) return null;

    const facts = getFacts(about, kind);
    return (
        <Box sx={{ mb: 2.5 }}>
            {(!!about.Rating || facts) && (
                <Stack direction='row' sx={{ flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.25 }}>
                    {!!about.Rating && <Rating value={about.Rating} />}
                    {facts && <Typography component='span'>{facts}</Typography>}
                </Stack>
            )}
            {!!about.Directors.length && <Typography variant='body2' sx={{ mt: 0.75, color: 'text.secondary' }}>{globalize.translate(kind === 'Series' ? 'AboutCreators' : 'AboutDirectors', about.Directors.join(', '))}</Typography>}
            {!!about.Actors.length && <Typography variant='body2' sx={{ mt: 0.75, color: 'text.secondary' }}>{globalize.translate('AboutActors', about.Actors.join(', '))}</Typography>}
            {about.TrailerId && <Trailer id={about.TrailerId} title={title} />}
        </Box>
    );
};

export default AboutMedia;
