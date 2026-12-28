import Button from '@mui/material/Button/Button';
import React, { FC } from 'react';
import { Link } from 'react-router-dom';

import { BRAND_NAME } from 'branding/brand';
import BrandMark from 'branding/BrandMark';
import { useSystemInfo } from 'hooks/useSystemInfo';

const ServerButton: FC = () => {
    const {
        data: systemInfo,
        isPending
    } = useSystemInfo();

    return (
        <Button
            variant='text'
            size='large'
            color='inherit'
            startIcon={<BrandMark size={36} />}
            component={Link}
            to='/'
            sx={{ fontFamily: 'var(--pf-font-heading)', fontSize: '1.2rem', fontWeight: 700 }}
        >
            {isPending ? '' : (systemInfo?.ServerName || BRAND_NAME)}
        </Button>
    );
};

export default ServerButton;
