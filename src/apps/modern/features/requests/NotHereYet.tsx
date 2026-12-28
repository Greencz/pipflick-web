import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { useMediaSearch } from './api';
import AskDialog from './AskDialog';
import MediaPoster from './MediaPoster';
import type { FoundMedia } from './types';
import { getStateText } from './utils';

const FEW = 12;
/** What is shown until the answer is here. */
const PLACES = [ 0, 1, 2, 3, 4, 5 ];

const FoundPoster: FC<{ media: FoundMedia, onOpen: (media: FoundMedia) => void }> = ({ media, onOpen }) => {
    const onClick = useCallback(() => onOpen(media), [ media, onOpen ]);
    const state = getStateText(media.State, media.Progress);

    return (
        <ButtonBase className='poster' onClick={onClick} sx={{ display: 'block', width: '100%', textAlign: 'left', font: 'inherit', borderRadius: 2 }}>
            <MediaPoster title={media.Title} url={media.PosterUrl} />
            <span className='poster-title'>{media.Title}</span>
            <span className='poster-year'>{[ media.Year, globalize.translate(media.Kind === 'Movie' ? 'RequestFilm' : 'RequestSeries') ].filter(Boolean).join(', ')}</span>
            {state && <span className='poster-state'>{state}</span>}
        </ButtonBase>
    );
};

/** Films and series the server does not have, below the ones it has. */
const NotHereYet: FC<{ term: string }> = ({ term }) => {
    const { data, isLoading, isError } = useMediaSearch(term);
    const [ open, setOpen ] = useState<FoundMedia>();
    const [ isAll, setIsAll ] = useState(false);
    const onClose = useCallback(() => setOpen(undefined), []);
    const onAll = useCallback(() => setIsAll(true), []);

    // Nothing to download with, so nobody needs to know about it
    if (data && !data.IsAvailable) return null;

    const isIncomplete = isError || data?.IsIncomplete;
    if (data && !data.Items.length && !isIncomplete) return null;

    return (
        <section className='padded-left padded-right' aria-labelledby='not-here-title'>
            <Typography id='not-here-title' variant='h2' className='sectionTitle' sx={{ mb: 0.5 }}>{globalize.translate('RequestsNotHere')}</Typography>
            <Typography sx={{ mb: 2, color: 'text.secondary' }}>{globalize.translate('RequestsNotHereHelp')}</Typography>
            {isIncomplete && <Alert severity='warning' sx={{ mb: 2 }}>{globalize.translate('RequestsIncomplete')}</Alert>}
            <ul className='posterGrid' aria-busy={isLoading}>
                {isLoading && PLACES.map(place => (
                    <li key={place}><Skeleton variant='rounded' animation='wave' sx={{ height: 'auto', aspectRatio: '2 / 3', borderRadius: 2 }} /></li>
                ))}
                {data?.Items.filter((_, place) => isAll || place < FEW).map(media => (
                    <li key={`${media.Kind}${media.ExternalId}`}><FoundPoster media={media} onOpen={setOpen} /></li>
                ))}
            </ul>
            {!isAll && data && data.Items.length > FEW && (
                <Button variant='text' color='inherit' onClick={onAll} sx={{ mt: 2, minHeight: 44 }}>{globalize.translate('RequestsShowAll', data.Items.length)}</Button>
            )}
            {open && <AskDialog media={open} onClose={onClose} />}
        </section>
    );
};

export default NotHereYet;
