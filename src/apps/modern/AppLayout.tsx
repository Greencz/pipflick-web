import React, { StrictMode, useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import { type Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Outlet, useLocation } from 'react-router-dom';

import AppBody from 'components/AppBody';
import CustomCss from 'components/CustomCss';
import OffsetAppBar from 'components/OffsetAppBar';
import ThemeCss from 'components/ThemeCss';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';

import AppToolbar from './components/AppToolbar';
import BottomBar from './components/bottomBar/BottomBar';
import AppDrawer, { isDrawerPath } from './components/drawers/AppDrawer';
import ConnectionHost from './features/connection/ConnectionHost';
import LibraryToolbar from './features/libraries/components/LibraryToolbar';
import { LibraryProvider } from './features/libraries/hooks/useLibrary';
import { isLibraryPath } from './features/libraries/utils/path';
import NoticeHost from './features/notifications/NoticeHost';
import DownloadDialog from './features/phone/DownloadDialog';
import PhoneHost from './features/phone/PhoneHost';
import SignedOutHost from './features/signedOut/SignedOutHost';
import SocialHost from './features/social/SocialHost';
import WatchTogetherHost from './features/watchTogether/WatchTogetherHost';

import './AppOverrides.scss';

/** The remote control has its own buttons at the bottom. */
const BARLESS_PATHS = [ '/queue', '/video', '/watch' ];

/** The page for links lies over the bar at the top, so no key may get into it. */
const COVERED = { inert: '' };

export const Component = () => {
    const [ isDrawerActive, setIsDrawerActive ] = useState(false);
    const { user } = useApi();
    const location = useLocation();

    const isMediumScreen = useMediaQuery((t: Theme) => t.breakpoints.up('md'));
    const isDrawerAvailable = isDrawerPath(location.pathname) && Boolean(user) && !isMediumScreen;
    const isDrawerOpen = isDrawerActive && isDrawerAvailable;

    const onToggleDrawer = useCallback(() => {
        setIsDrawerActive(!isDrawerActive);
    }, [ isDrawerActive, setIsDrawerActive ]);

    const onCloseDrawer = useCallback(() => setIsDrawerActive(false), []);
    useBackToClose(isDrawerOpen, onCloseDrawer);

    return (
        <LibraryProvider>
            <Box
                sx={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%'
                }}
            >
                <StrictMode>
                    <OffsetAppBar dense {...(location.pathname === '/watch' && COVERED)}>
                        <AppToolbar
                            isPhone={isDrawerAvailable}
                        />
                        {isLibraryPath(location.pathname) && <LibraryToolbar />}
                    </OffsetAppBar>

                    {
                        isDrawerAvailable && (
                            <AppDrawer
                                open={isDrawerOpen}
                                onClose={onToggleDrawer}
                                onOpen={onToggleDrawer}
                            />
                        )
                    }
                    {isDrawerAvailable && !BARLESS_PATHS.includes(location.pathname) && (
                        <BottomBar isBrowsing={isDrawerOpen} onBrowse={onToggleDrawer} />
                    )}
                </StrictMode>

                <Box
                    component='main'
                    sx={{
                        position: 'relative',
                        width: '100%',
                        flexGrow: 1
                    }}
                >
                    <AppBody>
                        <Outlet />
                    </AppBody>
                </Box>
            </Box>
            <WatchTogetherHost />
            <SocialHost />
            <NoticeHost />
            <PhoneHost />
            <ConnectionHost />
            <DownloadDialog />
            <SignedOutHost />
            <ThemeCss />
            <CustomCss />
        </LibraryProvider>
    );
};
