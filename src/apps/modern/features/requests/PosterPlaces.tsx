import Skeleton from '@mui/material/Skeleton';
import React, { type FC } from 'react';

const PLACES = [ 0, 1, 2, 3, 4, 5 ];

/** Where the posters will be, until the answer is here. Bright enough to be seen on the dark page. */
const PosterPlaces: FC = () => PLACES.map(place => (
    <li key={place}>
        <Skeleton variant='rounded' animation='wave' sx={{ height: 'auto', aspectRatio: '2 / 3', '@supports not (aspect-ratio: 1)': { '&::before': { content: '""', display: 'block', pt: '150%' } }, borderRadius: 2, bgcolor: 'rgba(255, 255, 255, .1)' }} />
    </li>
));

export default PosterPlaces;
