import { getDisplayVersion } from '@jellyfin/sdk/lib/utils/versioning';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import React from 'react';

import { BRAND_NAME } from 'branding/brand';
import BrandMark from 'branding/BrandMark';
import { useSystemInfo } from 'hooks/useSystemInfo';
import ListItemLink from 'components/ListItemLink';

const DrawerHeaderLink = () => {
    const { data: systemInfo } = useSystemInfo();

    return (
        <ListItemLink to='/'>
            <ListItemIcon sx={{ minWidth: 56 }}>
                <BrandMark size='2.5rem' />
            </ListItemIcon>
            <ListItemText
                primary={systemInfo?.ServerName || BRAND_NAME}
                secondary={getDisplayVersion(systemInfo?.Version)}
                slotProps={{
                    primary: { variant: 'h6' }
                }}
            />
        </ListItemLink>);
};

export default DrawerHeaderLink;
