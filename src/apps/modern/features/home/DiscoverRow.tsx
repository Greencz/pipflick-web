import Explore from '@mui/icons-material/Explore';
import Button from '@mui/material/Button';
import React, { type FC } from 'react';
import { Link } from 'react-router-dom';

import { useRequests } from 'apps/modern/features/requests/api';
import OnTheirWay from 'apps/modern/features/requests/OnTheirWay';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

/** What this person waits for, and on phones, where the menu has no room for it, the way to find more. */
const DiscoverRow: FC = () => {
    const { data: requests } = useRequests(true);
    if (!requests?.IsAvailable) return null;
    return (
        <div className='padded-left padded-right'>
            <OnTheirWay requests={requests.Items} />
            <Button component={Link} to='/discover' variant='outlined' color='inherit' startIcon={<Explore />} sx={{ display: { xs: 'inline-flex', md: 'none' }, minHeight: 48, mb: 3, px: 2.5, color: 'text.primary', fontSize: '0.95rem', borderColor: 'rgba(255, 255, 255, .28)' }}>
                {globalize.translate('HomeDiscover')}
            </Button>
        </div>
    );
};

export default DiscoverRow;
