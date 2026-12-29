import ChevronRight from '@mui/icons-material/ChevronRight';
import Download from '@mui/icons-material/Download';
import Lock from '@mui/icons-material/Lock';
import Notifications from '@mui/icons-material/Notifications';
import Tune from '@mui/icons-material/Tune';
import Widgets from '@mui/icons-material/Widgets';
import Alert from '@mui/material/Alert';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import globalize from 'lib/globalize';
import shell from 'scripts/shell';

import { useAppState } from './api';
import { askPhone } from './phone';
import UpdateNow from './UpdateNow';

interface RowProps {
    icon: ReactNode
    title: string
    help: string
    onClick: () => void
}

const Row: FC<RowProps> = ({ icon, title, help, onClick }) => (
    <ListItem disablePadding>
        <ListItemButton onClick={onClick} sx={{ minHeight: 72, borderRadius: 2 }}>
            <ListItemIcon>{icon}</ListItemIcon>
            <ListItemText primary={globalize.translate(title)} secondary={globalize.translate(help)} />
            <ChevronRight />
        </ListItemButton>
    </ListItem>
);

const openDownloads = () => shell.openDownloadManager();
const openSettings = () => shell.openClientSettings();
const addWidget = () => {
    askPhone('addWidget').catch((err: unknown) => console.warn('[Phone] the widget was not added', err));
};

/** Everything about the app on this phone, in one place. */
const ThisPhone: FC = () => {
    const navigate = useNavigate();
    const { data: state, isError, refetch } = useAppState();
    const [ isBusy, setIsBusy ] = useState(false);
    const lock = state?.lock;

    const onNotices = useCallback(() => navigate('/notificationsettings'), [ navigate ]);
    const onLock = useCallback(() => {
        if (!lock) return;
        setIsBusy(true);
        askPhone('appLock', { isOn: !lock.isOn }).then(() => refetch()).catch((err: unknown) => {
            console.warn('[Phone] the lock was not changed', err);
        }).finally(() => setIsBusy(false));
    }, [ lock, refetch ]);

    return (
        <>
            <Typography variant='h1' sx={{ mb: 2, fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('PhoneThis')}</Typography>
            {isError && <Alert severity='error'>{globalize.translate('PhoneAppFailed')}</Alert>}
            {state?.update && <UpdateNow state={state} onStarted={refetch} />}
            <List>
                <Row icon={<Notifications />} title='PhoneNotices' help='PhoneNoticesHelp' onClick={onNotices} />
                <Row icon={<Download />} title='PhoneDownloads' help='PhoneDownloadsHelp' onClick={openDownloads} />
                <Row icon={<Tune />} title='PhonePlayer' help='PhonePlayerHelp' onClick={openSettings} />
                {state?.canAddWidget && <Row icon={<Widgets />} title='PhoneWidget' help='PhoneWidgetHelp' onClick={addWidget} />}
                <ListItem disablePadding>
                    <ListItemButton onClick={onLock} disabled={isBusy || !lock?.isPossible} role='switch' aria-checked={!!lock?.isOn} sx={{ minHeight: 72, borderRadius: 2 }}>
                        <ListItemIcon><Lock /></ListItemIcon>
                        <ListItemText primary={globalize.translate('PhoneLock')} secondary={globalize.translate(lock?.isPossible === false ? 'PhoneLockImpossible' : 'PhoneLockHelp')} />
                        <Switch edge='end' checked={!!lock?.isOn} tabIndex={-1} disabled={!lock?.isPossible} slotProps={{ input: { 'aria-hidden': true } }} />
                    </ListItemButton>
                </ListItem>
            </List>
            {state && (
                <Stack spacing={0.5} sx={{ mt: 3, color: 'text.secondary', textAlign: 'center' }}>
                    <Typography variant='body2'>{globalize.translate('PhoneAppVersion', state.version)}</Typography>
                    {!state.update && <Typography variant='body2'>{globalize.translate('PhoneUpdateNone')}</Typography>}
                </Stack>
            )}
        </>
    );
};

export default ThisPhone;
