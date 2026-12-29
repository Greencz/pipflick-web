import Star from '@mui/icons-material/Star';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { formatRating } from './utils';

import './requests.scss';

/** What people think of it, from 0 to 10. */
const Rating: FC<{ value: number }> = ({ value }) => (
    <span className='mediaRating' role='img' aria-label={globalize.translate('AboutRating', formatRating(value))}><Star aria-hidden />{formatRating(value)}</span>
);

export default Rating;
