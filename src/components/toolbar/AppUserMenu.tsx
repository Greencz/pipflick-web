import AccountCircle from '@mui/icons-material/AccountCircle';
import AppSettingsAlt from '@mui/icons-material/AppSettingsAlt';
import AddToQueue from '@mui/icons-material/AddToQueue';
import BarChart from '@mui/icons-material/BarChart';
import Bookmarks from '@mui/icons-material/Bookmarks';
import Close from '@mui/icons-material/Close';
import DashboardIcon from '@mui/icons-material/Dashboard';
import Download from '@mui/icons-material/Download';
import Edit from '@mui/icons-material/Edit';
import Group from '@mui/icons-material/Group';
import Logout from '@mui/icons-material/Logout';
import PhoneAndroid from '@mui/icons-material/PhoneAndroid';
import PhonelinkLock from '@mui/icons-material/PhonelinkLock';
import Settings from '@mui/icons-material/Settings';
import Storage from '@mui/icons-material/Storage';
import Badge from '@mui/material/Badge';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu, { MenuProps } from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { type Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { FC, useCallback } from 'react';
import { Link } from 'react-router-dom';

import { useOfferedApp } from 'apps/modern/features/phone/api';
import { isInApp } from 'apps/modern/features/phone/phone';
import { useRequestNews, useRequests } from 'apps/modern/features/requests/api';
import { usePeople } from 'apps/modern/features/social/api';
import { appHost } from 'components/apphost';
import { AppFeature } from 'constants/appFeature';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import { useQuickConnectEnabled } from 'hooks/useQuickConnect';
import globalize from 'lib/globalize';
import shell from 'scripts/shell';
import Dashboard from 'utils/dashboard';

export const ID = 'app-user-menu';

interface AppUserMenuProps extends MenuProps {
    onMenuClose: () => void
}

const AppUserMenu: FC<AppUserMenuProps> = ({
    anchorEl,
    open,
    onMenuClose
}) => {
    useBackToClose(open, onMenuClose);
    // A phone has the lists in the bar below, and the rarest links in the settings: the menu fits without scrolling
    const isBigScreen = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'));
    const { user } = useApi();
    const { data: people } = usePeople();
    const { data: requests } = useRequests();
    const requestNews = useRequestNews();
    const asking = people?.filter(i => i.State === 'AskedYou').length;
    const { data: offeredApp } = useOfferedApp();
    const { data: isQuickConnectEnabled } = useQuickConnectEnabled();

    const onDownloadManagerClick = useCallback(() => {
        shell.openDownloadManager();
        onMenuClose();
    }, [ onMenuClose ]);

    const onClientSettingsClick = useCallback(() => {
        shell.openClientSettings();
        onMenuClose();
    }, [ onMenuClose ]);

    const onExitAppClick = useCallback(() => {
        appHost.exit();
        onMenuClose();
    }, [ onMenuClose ]);

    const onLogoutClick = useCallback(() => {
        Dashboard.logout();
        onMenuClose();
    }, [ onMenuClose ]);

    const onSelectServerClick = useCallback(() => {
        Dashboard.selectServer();
        onMenuClose();
    }, [ onMenuClose ]);

    return (
        <Menu
            anchorEl={anchorEl}
            anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'right'
            }}
            transformOrigin={{
                vertical: 'top',
                horizontal: 'right'
            }}
            id={ID}
            keepMounted
            open={open}
            onClose={onMenuClose}
        >
            <MenuItem
                component={Link}
                to={`/userprofile?userId=${user?.Id}`}
                onClick={onMenuClose}
            >
                <ListItemIcon>
                    <AccountCircle />
                </ListItemIcon>
                <ListItemText>
                    {globalize.translate('Profile')}
                </ListItemText>
            </MenuItem>
            <MenuItem component={Link} to='/friends' onClick={onMenuClose}>
                <ListItemIcon>
                    <Badge variant='dot' invisible={!asking} color='primary'><Group /></Badge>
                </ListItemIcon>
                <ListItemText>
                    {globalize.translate('Friends')}
                </ListItemText>
            </MenuItem>
            {isBigScreen && (
                <MenuItem component={Link} to='/lists' onClick={onMenuClose}>
                    <ListItemIcon>
                        <Bookmarks />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('Lists')}
                    </ListItemText>
                </MenuItem>
            )}
            <MenuItem component={Link} to='/statistics' onClick={onMenuClose}>
                <ListItemIcon>
                    <BarChart />
                </ListItemIcon>
                <ListItemText>
                    {globalize.translate('Statistics')}
                </ListItemText>
            </MenuItem>
            {(requests?.IsAvailable || !!requests?.Items.length) && (
                <MenuItem component={Link} to='/requests' onClick={onMenuClose}>
                    <ListItemIcon>
                        <Badge variant='dot' invisible={!requestNews} color='primary'><AddToQueue /></Badge>
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('Requests')}
                    </ListItemText>
                </MenuItem>
            )}
            <MenuItem
                component={Link}
                to='/mypreferencesmenu'
                onClick={onMenuClose}
            >
                <ListItemIcon>
                    <Settings />
                </ListItemIcon>
                <ListItemText>
                    {globalize.translate('Settings')}
                </ListItemText>
            </MenuItem>

            {(appHost.supports(AppFeature.DownloadManagement) || appHost.supports(AppFeature.ClientSettings)) && (
                <Divider />
            )}

            {appHost.supports(AppFeature.DownloadManagement) && (
                <MenuItem
                    onClick={onDownloadManagerClick}
                >
                    <ListItemIcon>
                        <Download />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate(isInApp() ? 'PhoneDownloads' : 'DownloadManager')}
                    </ListItemText>
                </MenuItem>
            )}

            {(isInApp() || offeredApp) && (
                <MenuItem component={Link} to='/phone' onClick={onMenuClose}>
                    <ListItemIcon>
                        <PhoneAndroid />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate(isInApp() ? 'PhoneThis' : 'PhoneApp')}
                    </ListItemText>
                </MenuItem>
            )}

            {appHost.supports(AppFeature.ClientSettings) && !isInApp() && (
                <MenuItem
                    onClick={onClientSettingsClick}
                >
                    <ListItemIcon>
                        <AppSettingsAlt />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ClientSettings')}
                    </ListItemText>
                </MenuItem>
            )}

            {/* ADMIN LINKS */}
            {user?.Policy?.IsAdministrator && ([
                <Divider key='admin-links-divider' />,
                <MenuItem
                    key='admin-dashboard-link'
                    component={Link}
                    to='/dashboard'
                    onClick={onMenuClose}
                >

                    <ListItemIcon>
                        <DashboardIcon />
                    </ListItemIcon>
                    <ListItemText primary={globalize.translate('TabDashboard')} />
                </MenuItem>,
                isBigScreen && <MenuItem
                    key='admin-metadata-link'
                    component={Link}
                    to='/metadata'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <Edit />
                    </ListItemIcon>
                    <ListItemText primary={globalize.translate('MetadataManager')} />
                </MenuItem>
            ])}

            <Divider />
            {isQuickConnectEnabled && (
                <MenuItem
                    component={Link}
                    to='/quickconnect'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <PhonelinkLock />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('QuickConnect')}
                    </ListItemText>
                </MenuItem>
            )}

            {appHost.supports(AppFeature.MultiServer) && (
                <MenuItem
                    onClick={onSelectServerClick}
                >
                    <ListItemIcon>
                        <Storage />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('SelectServer')}
                    </ListItemText>
                </MenuItem>
            )}

            <MenuItem
                onClick={onLogoutClick}
            >
                <ListItemIcon>
                    <Logout />
                </ListItemIcon>
                <ListItemText>
                    {globalize.translate('ButtonSignOut')}
                </ListItemText>
            </MenuItem>

            {appHost.supports(AppFeature.ExitMenu) && ([
                <Divider key='exit-menu-divider' />,
                <MenuItem
                    key='exit-menu-button'
                    onClick={onExitAppClick}
                >
                    <ListItemIcon>
                        <Close />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ButtonExitApp')}
                    </ListItemText>
                </MenuItem>
            ])}
        </Menu>
    );
};

export default AppUserMenu;
