import Bookmarks from '@mui/icons-material/Bookmarks';
import ChatBubble from '@mui/icons-material/ChatBubble';
import CloudOff from '@mui/icons-material/CloudOff';
import Download from '@mui/icons-material/Download';
import Event from '@mui/icons-material/Event';
import Group from '@mui/icons-material/Group';
import Settings from '@mui/icons-material/Settings';
import Storage from '@mui/icons-material/Storage';
import Tv from '@mui/icons-material/Tv';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import BrandMark from 'branding/BrandMark';
import EmptyState from 'components/EmptyState';
import LoadingComponent from 'components/loading/LoadingComponent';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { getUnreadCount, markRead, useNotices } from './api';
import type { Notice, NoticeKind } from './types';
import { getAgo, getNoticeText, openNotice } from './utils';

const ICONS: Record<NoticeKind, ReactNode> = {
    Group: <BrandMark kind='together' size={34} />,
    Plan: <Event />,
    Chat: <ChatBubble />,
    Request: <Download />,
    NewEpisode: <Tv />,
    Friend: <Group />,
    List: <Bookmarks />,
    AdminRequest: <Download />,
    AdminDisk: <Storage />,
    AdminApps: <CloudOff />
};

/** Only for screen readers, which cannot see the dot. */
const HIDDEN = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } as const;

const Row: FC<{ notice: Notice, onOpen: (notice: Notice) => void }> = ({ notice, onOpen }) => {
    const onClick = useCallback(() => onOpen(notice), [ notice, onOpen ]);
    return (
        <li>
            <ButtonBase
                onClick={onClick}
                sx={{ display: 'flex', gap: 1.5, justifyContent: 'flex-start', alignItems: 'flex-start', width: '100%', minHeight: 60, px: 1.5, py: 1.25, borderRadius: 2, textAlign: 'left', font: 'inherit', '&:hover, &:focus-visible': { bgcolor: 'action.hover' } }}
            >
                <Box
                    component='span'
                    aria-hidden
                    sx={{ display: 'grid', placeItems: 'center', flexShrink: 0, width: 40, height: 40, borderRadius: '50%', bgcolor: 'action.selected', color: notice.IsRead ? 'text.secondary' : 'text.primary' }}
                >
                    {ICONS[notice.Kind]}
                </Box>
                <Box component='span' sx={{ flexGrow: 1, minWidth: 0 }}>
                    {!notice.IsRead && <span style={HIDDEN}>{globalize.translate('NoticeUnread')}</span>}
                    <Typography component='span' sx={{ display: 'block', fontWeight: notice.IsRead ? 400 : 600, color: notice.IsRead ? 'text.secondary' : 'text.primary', overflowWrap: 'anywhere' }}>{getNoticeText(notice)}</Typography>
                    {notice.Kind === 'Chat' && notice.Details.Text && (
                        <Typography component='span' variant='body2' sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', color: 'text.secondary', overflowWrap: 'anywhere' }}>{notice.Details.Text}</Typography>
                    )}
                    <Typography component='span' variant='body2' sx={{ display: 'block', color: 'text.secondary' }}>{getAgo(notice.Date)}</Typography>
                </Box>
                {!notice.IsRead && <Box component='span' aria-hidden className='noticeDot' sx={{ flexShrink: 0, width: 10, height: 10, mt: 1, borderRadius: '50%', bgcolor: 'primary.main' }} />}
            </ButtonBase>
        </li>
    );
};

interface NoticeListProps {
    /** After something was opened, so that whatever this list is in can close. */
    onOpened?: () => void
}

/** Everything that happened, the latest first. */
const NoticeList: FC<NoticeListProps> = ({ onOpened }) => {
    const { api, user } = useApi();
    const navigate = useNavigate();
    const { data, isError, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useNotices();
    const [ hasFailed, setHasFailed ] = useState(false);
    const [ isBusy, setIsBusy ] = useState(false);

    const onOpen = useCallback((notice: Notice) => {
        if (!api) return;
        onOpened?.();
        openNotice(api, notice, navigate, user?.Id).catch((err: unknown) => {
            console.error('[Notifications] could not open it', err);
            toast(globalize.translate('SocialFailed'));
        });
    }, [ api, navigate, onOpened, user?.Id ]);
    const onReadAll = useCallback(() => {
        if (!api) return;
        setIsBusy(true);
        setHasFailed(false);
        markRead(api).catch((err: unknown) => {
            console.error('[Notifications] could not mark them as read', err);
            setHasFailed(true);
        }).finally(() => setIsBusy(false));
    }, [ api ]);
    const onMore = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);
    const onRetry = useCallback(() => {
        void refetch();
    }, [ refetch ]);

    if (!data) {
        return isError ? (
            <Alert severity='error' action={<Button color='inherit' onClick={onRetry}>{globalize.translate('Retry')}</Button>}>{globalize.translate('NoticesFailed')}</Alert>
        ) : <LoadingComponent />;
    }

    const notices = data.pages.flatMap(page => page.Items);
    return (
        <>
            {hasFailed && <Alert severity='error' sx={{ mb: 1 }}>{globalize.translate('SocialFailed')}</Alert>}
            <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', justifyContent: 'space-between', mb: 0.5 }}>
                <Button component={Link} to='/notificationsettings' variant='text' color='inherit' onClick={onOpened} startIcon={<Settings />} sx={{ minHeight: 44, px: 1.5, color: 'text.secondary' }}>{globalize.translate('Settings')}</Button>
                {getUnreadCount(data) > 0 && <Button variant='text' onClick={onReadAll} disabled={isBusy} sx={{ minHeight: 44 }}>{globalize.translate('NoticesReadAll')}</Button>}
            </Stack>
            {!notices.length && <EmptyState title={globalize.translate('NoticesEmptyTitle')}><p>{globalize.translate('NoticesEmpty')}</p></EmptyState>}
            <Stack component='ul' spacing={0.25} aria-label={globalize.translate('Notices')} sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {notices.map(notice => <Row key={notice.Id} notice={notice} onOpen={onOpen} />)}
            </Stack>
            {hasNextPage && <Button fullWidth onClick={onMore} disabled={isFetchingNextPage} sx={{ mt: 1, minHeight: 48 }}>{globalize.translate('ShowMore')}</Button>}
        </>
    );
};

export default NoticeList;
