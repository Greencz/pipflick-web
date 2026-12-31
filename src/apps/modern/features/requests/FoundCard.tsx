import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import React, { type FC, useCallback } from 'react';

import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';

import LiveCover, { hasCover } from './LiveCover';
import MediaPoster from './MediaPoster';
import PlayButton from './PlayButton';
import Rating from './Rating';
import type { FoundMedia } from './types';
import { getFoundText, isMeToo } from './utils';

interface FoundCardProps {
    media: FoundMedia
    /** Somebody has to say yes first. */
    hasToWait: boolean
    /** Shows what it is about, or the seasons of a series. */
    onOpen: (media: FoundMedia) => void
}

/** A film or series that is not here, or how far it is when somebody asked for it. */
const FoundCard: FC<FoundCardProps> = ({ media, hasToWait, onOpen }) => {
    const onClick = useCallback(() => onOpen(media), [ media, onOpen ]);

    const isCovered = hasCover(media);
    const state = isCovered && !media.AskedBy.length ? '' : getFoundText(media);
    const isHere = media.Request?.State === 'Arrived' && !!media.Request.ItemId;
    let text = hasToWait ? 'RequestAsk' : 'RequestGet';
    if (media.State !== 'None' && media.State !== 'Declined') text = 'RequestDetails';
    else if (media.Kind === 'Series') text = 'RequestPickSeasons';
    else if (isMeToo(media)) text = 'RequestMeToo';

    return (
        <div className='foundCard'>
            <ButtonBase className='poster' onClick={onClick} sx={{ display: 'block', width: '100%', textAlign: 'left', font: 'inherit', borderRadius: 2 }}>
                <span className='poster-place'>
                    <MediaPoster title={media.Title} url={media.PosterUrl} />
                    {isCovered && <LiveCover media={media} />}
                </span>
                <span className='poster-title'>{media.Title}</span>
                <span className='poster-year poster-facts'>{[ media.Year, globalize.translate(media.Kind === 'Movie' ? 'RequestFilm' : 'RequestSeries') ].filter(Boolean).join(', ')}{!!media.Rating && <Rating value={media.Rating} />}</span>
                {state && <span className='poster-state'>{state}</span>}
            </ButtonBase>
            {isHere && <PlayButton request={media.Request!} isWide />}
            {/* OK on the poster does the same, and the arrows have half as far to go */}
            {!isHere && !layoutManager.tv && (
                <Button
                    variant='outlined'
                    color='inherit'
                    fullWidth
                    onClick={onClick}
                    aria-label={`${globalize.translate(text)}: ${media.Title}`}
                    sx={{ minHeight: 44, mt: 'auto', px: 1, lineHeight: 1.2, borderColor: 'rgba(255, 255, 255, .28)' }}
                >
                    {globalize.translate(text)}
                </Button>
            )}
        </div>
    );
};

export default FoundCard;
