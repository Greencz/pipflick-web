import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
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
    alignItems: 'center',
    mb: 1,
    py: 1,
    pl: 0.5,
    pr: 1.75,
    minHeight: 64,
    border: '2px solid rgba(205, 192, 224, .28)',
    borderRadius: 3.5,
    cursor: 'pointer',
    '&:has(input:checked)': { borderColor: 'primary.main', bgcolor: 'rgba(183, 148, 255, .14)' },
    '&:has(input:focus-visible)': { outline: '3px solid', outlineColor: 'primary.light', outlineOffset: 2 }
} as const;

/** What the qualities are good for, how big they are and how long they take. */
const QualityCards: FC<QualityCardsProps> = ({ offer, qualities, chosen, minutes, title, onChoose }) => {
    const id = useId();
    const onChange = useCallback((_: ChangeEvent, value: string) => onChoose(value as MediaQuality), [ onChoose ]);
    return (
        <>
            <Typography id={id} variant='h3' sx={{ mt: 2.5, mb: 1.25, fontSize: '1.05rem', fontWeight: 700 }}>{title}</Typography>
            <RadioGroup aria-labelledby={id} value={chosen ?? ''} onChange={onChange}>
                {qualities.map(quality => {
                    const { size, time } = getExpectation(offer, quality, minutes);
                    return (
                        <Stack key={quality} component='label' direction='row' sx={CARD}>
                            <Radio value={quality} />
                            <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
                                <Typography component='span' sx={{ fontWeight: 650 }}>{getQualityName(quality)}</Typography>
                                <Typography component='span' variant='body2' sx={{ color: 'text.secondary' }}>{getQualityHelp(quality)}</Typography>
                            </Stack>
                            <Stack sx={{ flexShrink: 0, pl: 1, textAlign: 'right' }}>
                                {size && <Typography component='span'>{globalize.translate('RequestAbout', size)}</Typography>}
                                {time && <Typography component='span' variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('RequestAbout', time)}</Typography>}
                            </Stack>
                        </Stack>
                    );
                })}
            </RadioGroup>
        </>
    );
};

export default QualityCards;
