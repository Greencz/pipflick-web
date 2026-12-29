import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import React, { type FC, useCallback, useState } from 'react';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { askFor } from './api';
import LiveCover, { hasCover } from './LiveCover';
import MediaPoster from './MediaPoster';
import PlayButton from './PlayButton';
import Rating from './Rating';
import type { FoundMedia } from './types';
import { getErrorText, getFoundText, getOutcomeText, isMeToo } from './utils';

interface FoundCardProps {
    media: FoundMedia
    /** Somebody has to say yes first. */
    hasToWait: boolean
    /** Shows what it is about, or the seasons of a series. */
    onOpen: (media: FoundMedia) => void
}

/** A film or series that is not here, or how far it is when somebody asked for it. */
const FoundCard: FC<FoundCardProps> = ({ media, hasToWait, onOpen }) => {
    const { api } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);
    const onClick = useCallback(() => onOpen(media), [ media, onOpen ]);
    const onAsk = useCallback(() => {
        // Who joins somebody else has nothing to choose
        if (!isMeToo(media) || media.Kind === 'Series') {
            onOpen(media);
            return;
        }
        if (!api) return;
        setIsBusy(true);
        askFor(api, media.Kind, media.ExternalId)
            .then(outcome => toast(`${media.Title}: ${getOutcomeText(outcome, media.DateOut)}`))
            .catch((err: unknown) => {
                console.error('[FoundCard] could not ask', err);
                toast(getErrorText(err));
            })
            .finally(() => setIsBusy(false));
    }, [ api, media, onOpen ]);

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
            {isHere ? <PlayButton request={media.Request!} isWide /> : (
                <Button
                    variant='outlined'
                    color='inherit'
                    fullWidth
                    disabled={isBusy}
                    onClick={onAsk}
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
