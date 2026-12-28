import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import React, { type FC } from 'react';
import { Link, useLocation } from 'react-router-dom';

import WatchTogetherButton from 'apps/modern/features/watchTogether/WatchTogetherButton';
import { BRAND_NAME } from 'branding/brand';
import BrandMark from 'branding/BrandMark';
import { appRouter, PUBLIC_PATHS } from 'components/router/appRouter';
import BaseToolbar from 'components/toolbar/AppToolbar';
import ServerButton from 'components/toolbar/ServerButton';

import RemotePlayButton from './RemotePlayButton';
import SearchButton from './SearchButton';
import UserViewNav from './userViews/UserViewNav';

interface AppToolbarProps {
    /** Phones have most of this in the bar at the bottom. */
    isPhone: boolean
}

const AppToolbar: FC<AppToolbarProps> = ({
    isPhone
}) => {
    const location = useLocation();

    // The video osd does not show the standard toolbar
    if (location.pathname === '/video') return null;

    // Only show the back button in apps when appropriate
    const isBackButtonAvailable = window.NativeShell && appRouter.canGoBack(location.pathname);

    // Check if the current path is a public path to hide user content
    const isPublicPath = PUBLIC_PATHS.includes(location.pathname);

    return (
        <BaseToolbar
            buttons={!isPublicPath && (
                <>
                    {!isPhone && <WatchTogetherButton />}
                    <RemotePlayButton />
                    {!isPhone && <SearchButton />}
                </>
            )}
            isDrawerAvailable={false}
            isDrawerOpen={false}
            isBackButtonAvailable={isBackButtonAvailable}
            isUserMenuAvailable={!isPublicPath}
            className='padded-left padded-right'
        >
            {isPhone && !isPublicPath && (
                <Button
                    variant='text'
                    color='inherit'
                    component={Link}
                    to='/'
                    startIcon={<BrandMark size={34} />}
                    sx={{ minHeight: 48, px: 0.5, fontFamily: 'var(--pf-font-heading)', fontSize: '1.2rem', fontWeight: 700 }}
                >
                    {BRAND_NAME}
                </Button>
            )}

            {/* The sign-in page shows the whole logo itself */}
            {!isPhone && location.pathname !== '/login' && (
                <Stack
                    direction='row'
                    spacing={0.5}
                >
                    <ServerButton />

                    {!isPublicPath && (
                        <UserViewNav />
                    )}
                </Stack>
            )}
        </BaseToolbar>
    );
};

export default AppToolbar;
