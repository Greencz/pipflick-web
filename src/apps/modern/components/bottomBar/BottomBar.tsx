import Bookmarks from '@mui/icons-material/Bookmarks';
import GridView from '@mui/icons-material/GridView';
import Home from '@mui/icons-material/Home';
import Search from '@mui/icons-material/Search';
import Badge from '@mui/material/Badge';
import React, { type FC, type PropsWithChildren, type ReactNode, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { useWatchGroups } from 'apps/modern/features/watchTogether/api';
import PersonDot from 'apps/modern/features/watchTogether/PersonDot';
import { useWatchTogether } from 'apps/modern/features/watchTogether/useWatchTogether';
import { getGroupName } from 'apps/modern/features/watchTogether/utils';
import { watchTogether } from 'apps/modern/features/watchTogether/watchTogether';
import BrandMark from 'branding/BrandMark';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useIsKeyboardOpen } from './useIsKeyboardOpen';

const ICON_SIZE = 26;

const Item: FC<PropsWithChildren<{ icon: ReactNode }>> = ({ icon, children }) => (
    <>
        <span className='bottomBar-icon' aria-hidden>{icon}</span>
        <span className='bottomBar-label'>{children}</span>
    </>
);

interface BottomBarProps {
    isBrowsing: boolean
    onBrowse: () => void
}

/** Where to go, in reach of the thumb. Only on phones. */
const BottomBar: FC<BottomBarProps> = ({ isBrowsing, onBrowse }) => {
    const { user } = useApi();
    const { pathname } = useLocation();
    const { connectedId } = useWatchTogether();
    const { data: groups } = useWatchGroups();
    const isKeyboardOpen = useIsKeyboardOpen();
    const onTogether = useCallback(() => watchTogether.openPanel(), []);

    if (isKeyboardOpen) return null;

    const current = (path: string) => pathname === path ? 'page' : undefined;
    const group = groups?.find(i => i.Id === connectedId);
    const isInvited = !!groups?.some(i => !i.IsJoined);
    const other = group?.Members.find(member => member.UserId !== user?.Id);

    return (
        <nav className='bottomBar' aria-label={globalize.translate('Menu')}>
            <Link className='bottomBar-item' to='/home' aria-current={current('/home')}>
                <Item icon={<Home />}>{globalize.translate('BarHome')}</Item>
            </Link>
            <button type='button' className='bottomBar-item' aria-expanded={isBrowsing} onClick={onBrowse}>
                <Item icon={<GridView />}>{globalize.translate('Browse')}</Item>
            </button>
            {user?.Policy?.SyncPlayAccess !== 'None' && (
                <button
                    type='button'
                    className='bottomBar-item'
                    aria-label={group ? globalize.translate('WatchTogetherWith', getGroupName(group, user?.Id)) : globalize.translate('WatchTogether')}
                    onClick={onTogether}
                >
                    <Item icon={(
                        <Badge color='primary' variant='dot' overlap='circular' invisible={!isInvited}>
                            {other ? <PersonDot name={other.Name} color={other.Color} size={ICON_SIZE} isDimmed={!other.IsConnected} /> : <BrandMark kind='together' size={34} />}
                        </Badge>
                    )}>
                        {globalize.translate('BarTogether')}
                    </Item>
                </button>
            )}
            <Link className='bottomBar-item' to='/lists' aria-current={current('/lists')}>
                <Item icon={<Bookmarks />}>{globalize.translate('Lists')}</Item>
            </Link>
            <Link className='bottomBar-item' to='/search' aria-current={current('/search')}>
                <Item icon={<Search />}>{globalize.translate('BarSearch')}</Item>
            </Link>
        </nav>
    );
};

export default BottomBar;
