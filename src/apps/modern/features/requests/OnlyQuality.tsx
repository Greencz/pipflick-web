import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { getExpectation, getQualityName } from './quality';
import type { MediaQuality, QualityOffer } from './types';

interface OnlyQualityProps {
    offer: QualityOffer
    quality: MediaQuality
    minutes?: number | null
}

/** Where there is nothing to choose, one line says what comes. */
const OnlyQuality: FC<OnlyQualityProps> = ({ offer, quality, minutes }) => {
    const { size, time } = getExpectation(offer, quality, minutes);
    return (
        <>
            <Typography sx={{ mt: 2 }}>
                {`${globalize.translate('Quality')}: `}
                <strong>{getQualityName(quality)}</strong>
                {[ size, time ].filter((i): i is string => !!i).map(i => ` · ${globalize.translate('RequestAbout', i)}`).join('')}
            </Typography>
            {!time && <Typography variant='body2' sx={{ mt: 0.5, color: 'text.secondary' }}>{globalize.translate('QualityTimeLater')}</Typography>}
        </>
    );
};

export default OnlyQuality;
