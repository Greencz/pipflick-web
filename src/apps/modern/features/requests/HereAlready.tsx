import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import Poster from '../social/Poster';

/** Films and series that can be watched right away. */
const HereAlready: FC<{ items: BaseItemDto[] }> = ({ items }) => (
    <section aria-labelledby='here-title' style={{ marginBottom: '2em' }}>
        <Typography id='here-title' variant='h2' sx={{ mb: 1.5, fontSize: '1.25rem', fontWeight: 700 }}>{globalize.translate('DiscoverHere')}</Typography>
        <ul className='posterGrid'>
            {items.map(item => <li key={item.Id}><Poster item={item} /></li>)}
        </ul>
    </section>
);

export default HereAlready;
