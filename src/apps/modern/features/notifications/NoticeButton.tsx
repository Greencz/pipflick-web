import Notifications from '@mui/icons-material/Notifications';
import NotificationsNone from '@mui/icons-material/NotificationsNone';
import Badge from '@mui/material/Badge';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import type { Theme } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type FC, type MouseEvent, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { setSlots } from 'apps/modern/features/watchTogether/links/slots';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import { getUnreadCount, refreshNotices, useNotices } from './api';
import NoticeList from './NoticeList';

const ID = 'notice-popover';

/** The bell. Opens the list below it, or on a page of its own on phones. */
const NoticeButton: FC = () => {
    const { __legacyApiClient__: apiClient } = useApi();
    const navigate = useNavigate();
    const { data } = useNotices();
    const hasRoom = useMediaQuery((t: Theme) => t.breakpoints.up('md'));
    const [ anchor, setAnchor ] = useState<HTMLElement | null>(null);
    const isOpen = !!anchor && hasRoom;
    const unread = getUnreadCount(data);

    useEffect(() => apiClient?.subscribe([ 'Notifications' ], () => {
        void refreshNotices();
    }), [ apiClient ]);

    const onClick = useCallback((event: MouseEvent<HTMLElement>) => {
        if (hasRoom) setAnchor(event.currentTarget);
        else navigate('/notifications');
    }, [ hasRoom, navigate ]);
    const onClose = useCallback(() => setAnchor(null), []);
    useBackToClose(isOpen, onClose);
    // The cards in the corner would lie over the list
    useEffect(() => {
        if (!isOpen) return;
        setSlots({ isBellOpen: true });
        return () => setSlots({ isBellOpen: false });
    }, [ isOpen ]);

    const label = unread ? globalize.translate('NoticesCount', unread) : globalize.translate('Notices');
    return (
        <>
            <Tooltip title={globalize.translate('Notices')} disableTouchListener>
                <IconButton
                    size='large'
                    color='inherit'
                    className='noticeButton'
                    aria-label={label}
                    aria-haspopup={hasRoom ? 'dialog' : undefined}
                    aria-controls={isOpen ? ID : undefined}
                    onClick={onClick}
                    sx={{ minWidth: 48, minHeight: 48 }}
                >
                    <Badge badgeContent={unread} max={99} color='primary' slotProps={{ badge: { style: { fontSize: 12 } } }}>
                        {unread ? <Notifications /> : <NotificationsNone />}
                    </Badge>
                </IconButton>
            </Tooltip>
            <Popover
                id={ID}
                open={isOpen}
                anchorEl={anchor}
                onClose={onClose}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{ paper: { role: 'dialog', 'aria-label': globalize.translate('Notices'), sx: { width: 420, maxWidth: '100%', maxHeight: '75vh', p: 1.5 } } }}
            >
                <Typography variant='h2' sx={{ px: 1.5, pt: 0.5, pb: 1, fontSize: '1.2rem', fontWeight: 700 }}>{globalize.translate('Notices')}</Typography>
                {isOpen && <NoticeList onOpened={onClose} />}
            </Popover>
        </>
    );
};

export default NoticeButton;
