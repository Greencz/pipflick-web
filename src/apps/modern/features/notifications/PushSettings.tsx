import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { askPhone, isInApp } from '../phone/phone';

import { refreshDevices, removeDevice, sendTest, useDevices } from './api';
import { getObstacle, turnOffPush, turnOnPush } from './push';
import type { PushDevice } from './types';
import { getAgo } from './utils';

interface DeviceRowProps {
    device: PushDevice
    isBusy: boolean
    onRemove: (device: PushDevice) => void
}

const DeviceRow: FC<DeviceRowProps> = ({ device, isBusy, onRemove }) => {
    const onClick = useCallback(() => onRemove(device), [ device, onRemove ]);
    return (
        <Stack component='li' direction='row' spacing={2} sx={{ alignItems: 'center', minHeight: 60 }}>
            <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{device.IsThis ? globalize.translate('NoticeDeviceThis', device.Name) : device.Name}</Typography>
                <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('NoticeDeviceSeen', getAgo(device.DateLastSeen))}</Typography>
            </Stack>
            <Button color='inherit' variant='outlined' onClick={onClick} disabled={isBusy} aria-label={globalize.translate('NoticeDeviceRemove', device.Name)} sx={{ minHeight: 44 }}>{globalize.translate('ButtonRemove')}</Button>
        </Stack>
    );
};

/** The phone asks only once or twice. After that, only its settings help. */
const NOT_ALLOWED_IN_APP = 'NoticeNotAllowedInApp';

const openPhoneSettings = () => {
    askPhone('pushSettings').catch((err: unknown) => console.warn('[Notifications] the settings of the phone did not open', err));
};

const TITLE = { mb: 1, fontSize: '1.1rem', color: 'text.secondary' } as const;

/** Whether messages reach this device while PipFlick is closed, and which others they reach. */
const PushSettings: FC = () => {
    const { api, user } = useApi();
    const { data, isError } = useDevices();
    const [ obstacle, setObstacle ] = useState(getObstacle);
    const [ isBusy, setIsBusy ] = useState(false);
    const [ message, setMessage ] = useState<{ key: string, severity: 'success' | 'error' | 'info' }>();
    const here = data?.Devices.find(i => i.IsThis);

    const run = useCallback((action: () => Promise<{ key: string, severity: 'success' | 'info' } | undefined>, failure: string) => {
        setIsBusy(true);
        setMessage(undefined);
        action().then(setMessage).catch((err: unknown) => {
            console.error('[Notifications] that did not work', err);
            setMessage({ key: failure, severity: 'error' });
        }).finally(() => {
            setObstacle(getObstacle());
            setIsBusy(false);
        });
    }, []);

    const onTurnOn = useCallback(() => run(async () => (
        await turnOnPush(api!, user!.Id!) ? undefined : { key: isInApp() ? NOT_ALLOWED_IN_APP : 'NoticeNotAllowedYet', severity: 'info' }
    ), 'NoticeTurnOnFailed'), [ api, run, user ]);
    const onRemove = useCallback((device: PushDevice) => run(async () => {
        if (device.IsThis && !getObstacle()) {
            await turnOffPush(api!, user!.Id!, device.Id);
        } else {
            await removeDevice(api!, device.Id);
            await refreshDevices();
        }
        return undefined;
    }, 'SocialFailed'), [ api, run, user ]);
    const onTurnOff = useCallback(() => {
        if (here) onRemove(here);
    }, [ here, onRemove ]);
    const onTest = useCallback(() => run(async () => {
        await sendTest(api!, here!.Id);
        return { key: 'NoticeTestSent', severity: 'success' };
    }, 'NoticeTestFailed'), [ api, here, run ]);

    if (isError) return <Alert severity='error' sx={{ mb: 4 }}>{globalize.translate('NoticesFailed')}</Alert>;
    if (!data) return null;

    return (
        <>
            <Stack component='section' aria-labelledby='notice-here-title' sx={{ mb: 5 }}>
                <Typography id='notice-here-title' variant='h2' sx={TITLE}>{globalize.translate('NoticeHere')}</Typography>
                {obstacle && <Alert severity='info'>{globalize.translate(`Notice${obstacle}`)}</Alert>}
                {!obstacle && (
                    <>
                        <Typography sx={{ mb: 2 }}>{globalize.translate(here ? 'NoticeHereOn' : 'NoticeHereOff')}</Typography>
                        {here ? (
                            <Stack direction='row' spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                                <Button variant='contained' onClick={onTest} disabled={isBusy} sx={{ minHeight: 48 }}>{globalize.translate('NoticeSendTest')}</Button>
                                <Button color='inherit' onClick={onTurnOff} disabled={isBusy} sx={{ minHeight: 48 }}>{globalize.translate('NoticeTurnOff')}</Button>
                            </Stack>
                        ) : (
                            <Button variant='contained' onClick={onTurnOn} disabled={isBusy} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>{globalize.translate(isBusy ? 'NoticeTurningOn' : 'NoticeTurnOn')}</Button>
                        )}
                    </>
                )}
                <div role='status'>
                    {message && (
                        <Alert
                            severity={message.severity}
                            sx={{ mt: 2 }}
                            action={message.key === NOT_ALLOWED_IN_APP && <Button color='inherit' onClick={openPhoneSettings} sx={{ minHeight: 44 }}>{globalize.translate('Settings')}</Button>}
                        >
                            {globalize.translate(message.key)}
                        </Alert>
                    )}
                </div>
            </Stack>
            {data.Devices.length > 0 && (
                <Stack component='section' aria-labelledby='notice-devices-title' sx={{ mb: 5 }}>
                    <Typography id='notice-devices-title' variant='h2' sx={TITLE}>{globalize.translate('NoticeDevices')}</Typography>
                    <Stack component='ul' sx={{ m: 0, p: 0, listStyle: 'none' }}>
                        {data.Devices.map(device => <DeviceRow key={device.Id} device={device} isBusy={isBusy} onRemove={onRemove} />)}
                    </Stack>
                </Stack>
            )}
        </>
    );
};

export default PushSettings;
