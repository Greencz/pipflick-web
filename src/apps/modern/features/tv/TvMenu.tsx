import AddToQueue from '@mui/icons-material/AddToQueue';
import BarChart from '@mui/icons-material/BarChart';
import Bookmarks from '@mui/icons-material/Bookmarks';
import Close from '@mui/icons-material/Close';
import Explore from '@mui/icons-material/Explore';
import Favorite from '@mui/icons-material/Favorite';
import Group from '@mui/icons-material/Group';
import Home from '@mui/icons-material/Home';
import Logout from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import Notifications from '@mui/icons-material/Notifications';
import Search from '@mui/icons-material/Search';
import Settings from '@mui/icons-material/Settings';
import Storage from '@mui/icons-material/Storage';
import Badge from '@mui/material/Badge';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import React, { type FC, type MouseEvent, type PropsWithChildren, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import LibraryIcon from 'apps/modern/components/LibraryIcon';
import { getUnreadCount, useNotices } from 'apps/modern/features/notifications/api';
import { useRequestNews, useRequests } from 'apps/modern/features/requests/api';
import { usePeople } from 'apps/modern/features/social/api';
import { useWatchGroups } from 'apps/modern/features/watchTogether/api';
import { watchTogether } from 'apps/modern/features/watchTogether/watchTogether';
import BrandMark from 'branding/BrandMark';
import { appHost } from 'components/apphost';
import { appRouter } from 'components/router/appRouter';
import { AppFeature } from 'constants/appFeature';
import { useUserViews } from 'hooks/api/useUserViews';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';
import inputManager from 'scripts/inputManager';
import Dashboard from 'utils/dashboard';

import { getCurrentEntry } from './menuEntries';
import { tvFocus } from './tvFocus';

const MORE_ID = 'tv-more-menu';

const Label: FC<PropsWithChildren<{ icon: ReactNode, hasNews?: boolean }>> = ({ icon, hasNews = false, children }) => (
    <>
        <span className='tvMenu-icon' aria-hidden><Badge variant='dot' color='primary' invisible={!hasNews}>{icon}</Badge></span>
        <span className='tvMenu-label'>{children}</span>
    </>
);

interface MoreMenuProps {
    anchor: HTMLElement | null
    onClose: () => void
}

/** What is needed less often than the films. */
const MoreMenu: FC<MoreMenuProps> = ({ anchor, onClose }) => {
    const { data: notices } = useNotices();
    const { data: people } = usePeople();
    const { data: requests } = useRequests();
    const requestNews = useRequestNews();
    useBackToClose(!!anchor, onClose);

    const onSignOut = useCallback(() => {
        onClose();
        Dashboard.logout();
    }, [ onClose ]);
    const onSelectServer = useCallback(() => {
        onClose();
        Dashboard.selectServer();
    }, [ onClose ]);
    const onExit = useCallback(() => {
        onClose();
        appHost.exit();
    }, [ onClose ]);

    const links = [
        { to: '/notifications', icon: <Notifications />, label: 'Notices', hasNews: getUnreadCount(notices) > 0 },
        { to: '/lists', icon: <Bookmarks />, label: 'Lists' },
        { to: '/home?tab=1', icon: <Favorite />, label: 'Favorites' },
        { to: '/friends', icon: <Group />, label: 'Friends', hasNews: people?.some(i => i.State === 'AskedYou') },
        ...(requests?.IsAvailable || requests?.Items.length ? [ { to: '/requests', icon: <AddToQueue />, label: 'Requests', hasNews: !!requestNews } ] : []),
        { to: '/statistics', icon: <BarChart />, label: 'Statistics' },
        { to: '/mypreferencesmenu', icon: <Settings />, label: 'Settings' }
    ];

    return (
        <Menu
            id={MORE_ID}
            anchorEl={anchor}
            open={!!anchor}
            onClose={onClose}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        >
            {links.map(({ to, icon, label, hasNews }) => (
                <MenuItem key={to} component={Link} to={to} onClick={onClose}>
                    <ListItemIcon><Badge variant='dot' color='primary' invisible={!hasNews}>{icon}</Badge></ListItemIcon>
                    <ListItemText>{globalize.translate(label)}</ListItemText>
                </MenuItem>
            ))}
            {appHost.supports(AppFeature.MultiServer) && (
                <MenuItem onClick={onSelectServer}>
                    <ListItemIcon><Storage /></ListItemIcon>
                    <ListItemText>{globalize.translate('SelectServer')}</ListItemText>
                </MenuItem>
            )}
            <MenuItem onClick={onSignOut}>
                <ListItemIcon><Logout /></ListItemIcon>
                <ListItemText>{globalize.translate('ButtonSignOut')}</ListItemText>
            </MenuItem>
            {appHost.supports(AppFeature.ExitMenu) && (
                <MenuItem onClick={onExit}>
                    <ListItemIcon><Close /></ListItemIcon>
                    <ListItemText>{globalize.translate('ButtonExitApp')}</ListItemText>
                </MenuItem>
            )}
        </Menu>
    );
};

/** The menu at the left edge of a TV. Only pictures until somebody goes there, then with words. */
const TvMenu: FC = () => {
    const { user } = useApi();
    const { pathname, search } = useLocation();
    const { data: views } = useUserViews({ userId: user?.Id });
    const { data: requests } = useRequests();
    const { data: groups } = useWatchGroups();
    const [ anchor, setAnchor ] = useState<HTMLElement | null>(null);
    const ref = useRef<HTMLElement>(null);

    const libraries = useMemo(() => (views?.Items ?? []).map(view => ({
        view,
        to: appRouter.getRouteUrl(view, { context: view.CollectionType }).substring(1)
    })), [ views ]);
    const current = getCurrentEntry(`${pathname}${search}`, libraries.map(i => i.to));

    const onTogether = useCallback(() => watchTogether.openPanel(), []);
    const onMore = useCallback((e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget), []);
    const onMoreClose = useCallback(() => setAnchor(null), []);

    useEffect(() => {
        const menu = ref.current;
        if (!menu) return;
        const onCommand = (e: CustomEvent<{ command: string }>) => {
            const { command } = e.detail;
            // On the first page there is nothing to go back to, so Back leaves the app from here
            if (command === 'right' || (command === 'back' && appRouter.canGoBack())) {
                e.preventDefault();
                tvFocus.focusPage();
            }
        };
        inputManager.on(menu, onCommand);
        return () => inputManager.off(menu, onCommand);
    }, []);

    const getProps = (entry: string) => ({
        className: 'tvMenu-item',
        'aria-current': current === entry ? 'page' as const : undefined
    });

    return (
        <>
            <nav ref={ref} className='tvMenu focuscontainer' data-tv-menu aria-label={globalize.translate('Menu')}>
                <div className='tvMenu-items'>
                    <Link to='/search' {...getProps('/search')}><Label icon={<Search />}>{globalize.translate('BarSearch')}</Label></Link>
                    <Link to='/home' {...getProps('/home')}><Label icon={<Home />}>{globalize.translate('BarHome')}</Label></Link>
                    {user?.Policy?.SyncPlayAccess !== 'None' && (
                        <button type='button' {...getProps('together')} onClick={onTogether}>
                            <Label icon={<BrandMark kind='together' size='1.7em' />} hasNews={groups?.some(i => !i.IsJoined)}>{globalize.translate('BarTogether')}</Label>
                        </button>
                    )}
                    {requests?.IsAvailable && <Link to='/discover' {...getProps('/discover')}><Label icon={<Explore />}>{globalize.translate('Discover')}</Label></Link>}
                    {libraries.map(({ view, to }) => (
                        <Link key={view.Id} to={to} {...getProps(to)}><Label icon={<LibraryIcon item={view} />}>{view.Name}</Label></Link>
                    ))}
                    <button
                        type='button'
                        {...getProps('more')}
                        aria-haspopup='menu'
                        aria-expanded={!!anchor}
                        aria-controls={anchor ? MORE_ID : undefined}
                        onClick={onMore}
                    >
                        <Label icon={<MenuIcon />}>{globalize.translate('ButtonMore')}</Label>
                    </button>
                </div>
            </nav>
            <MoreMenu anchor={anchor} onClose={onMoreClose} />
        </>
    );
};

export default TvMenu;
