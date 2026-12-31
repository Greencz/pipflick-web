import Check from '@mui/icons-material/Check';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useId } from 'react';

import globalize from 'lib/globalize';

import { getExpectation, getQualityHelp, getQualityName } from './quality';
import type { MediaQuality, QualityOffer } from './types';

interface QualityCardsProps {
    offer: QualityOffer
    qualities: MediaQuality[]
    chosen?: MediaQuality
    /** How long all of it is. */
    minutes?: number | null
    title: string
    onChoose: (quality: MediaQuality) => void
}

const CARD = {
    position: 'relative',
    justifyContent: 'center',
    px: 1.25,
    py: 1,
    minHeight: 76,
    border: '2px solid rgba(205, 192, 224, .28)',
    borderRadius: 3,
    cursor: 'pointer',
    '& svg': { display: 'none' },
    '&:has(input:checked)': { borderColor: 'primary.main', bgcolor: 'rgba(183, 148, 255, .14)' },
    '&:has(input:checked) svg': { display: 'block' },
    '&:has(input:focus-visible)': { outline: '3px solid', outlineColor: 'primary.light', outlineOffset: 2 }
} as const;

/** The whole card is the button, the round mark itself is not shown. */
const WHOLE_CARD = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', m: 0, opacity: 0, cursor: 'pointer' } as const;

/** Side by side, so that everything there is to choose from is seen at once. */
const getColumns = (count: number) => (count > 3 ? { xs: 'repeat(2, 1fr)', sm: `repeat(${count}, 1fr)` } : `repeat(${count}, 1fr)`);

/** How big the qualities are and how long they take, and what the chosen one is good for. */
const QualityCards: FC<QualityCardsProps> = ({ offer, qualities, chosen, minutes, title, onChoose }) => {
    const id = useId();
    const onChange = useCallback((event: ChangeEvent<HTMLInputElement>) => onChoose(event.target.value as MediaQuality), [ onChoose ]);
    const about = chosen && getExpectation(offer, chosen, minutes);
    return (
        <>
            <Typography id={id} variant='h3' sx={{ mt: 2.5, mb: 1.25, fontSize: '1.05rem', fontWeight: 700 }}>{title}</Typography>
            <Box role='radiogroup' aria-labelledby={id} sx={{ display: 'grid', gap: 1, gridTemplateColumns: getColumns(qualities.length) }}>
                {qualities.map(quality => {
                    const { size, time } = getExpectation(offer, quality, minutes);
                    return (
                        <Stack key={quality} component='label' sx={CARD}>
                            <Box component='input' type='radio' name={id} value={quality} checked={quality === chosen} onChange={onChange} sx={WHOLE_CARD} />
                            <Stack direction='row' sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                                <Typography component='span' sx={{ fontWeight: 650 }}>{getQualityName(quality)}</Typography>
                                <Check aria-hidden sx={{ fontSize: '1.1rem', color: 'primary.main' }} />
                            </Stack>
                            {size && <Typography component='span' variant='body2'>{size}</Typography>}
                            {time && <Typography component='span' variant='body2' sx={{ color: 'text.secondary' }}>{time}</Typography>}
                        </Stack>
                    );
                })}
            </Box>
            {chosen && qualities.includes(chosen) && (
                <Typography variant='body2' sx={{ mt: 1, color: 'text.secondary' }}>
                    {[ getQualityHelp(chosen), ...[ about?.size, about?.time ].filter((i): i is string => !!i).map(i => globalize.translate('RequestAbout', i)) ].join(' · ')}
                </Typography>
            )}
            {!about?.time && <Typography variant='body2' sx={{ mt: 0.5, color: 'text.secondary' }}>{globalize.translate('QualityTimeLater')}</Typography>}
        </>
    );
};

export default QualityCards;
