import OpenInNew from '@mui/icons-material/OpenInNew';
import Button, { type ButtonProps } from '@mui/material/Button';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { useOfferedApp } from './api';
import { getAppLink } from './appLink';
import { isInApp } from './phone';

export const isAndroid = () => /android/i.test(navigator.userAgent);

/** Takes a page over to the app. Only in a browser on an Android phone, and only where the server has the app. */
const OpenInApp: FC<ButtonProps & { page?: string }> = ({ page = window.location.href, ...props }) => {
    const isWanted = isAndroid() && !isInApp();
    const { data: app } = useOfferedApp(isWanted);
    if (!isWanted || !app) return null;
    return (
        <Button size='large' variant='outlined' startIcon={<OpenInNew />} {...props} href={getAppLink(page, app.Package)} sx={{ minHeight: 48, ...props.sx }}>
            {globalize.translate('PhoneAppOpen')}
        </Button>
    );
};

export default OpenInApp;
