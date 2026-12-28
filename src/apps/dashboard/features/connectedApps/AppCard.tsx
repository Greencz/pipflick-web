import CheckCircle from '@mui/icons-material/CheckCircle';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useEffect, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { type AppCheck, type AppKind, checkApp, type ConnectedApp, saveApp } from './api';

const PORTS: Record<AppKind, number> = { Radarr: 7878, Sonarr: 8989, Bazarr: 6767 };

/** What the server does with a new film when nothing is chosen, so show it as chosen. */
const pickDefaults = (check: AppCheck) => ({
    QualityProfileId: (check.QualityProfiles?.find(i => i.Name.includes('1080')) || check.QualityProfiles?.[0])?.Id,
    RootFolder: check.RootFolders?.[0]
});

interface AppCardProps {
    kind: AppKind
    app: ConnectedApp
}

/** Connects one app: where it is, its key, and what to do with new films or series. */
const AppCard: FC<AppCardProps> = ({ kind, app }) => {
    const { api } = useApi();
    const [ url, setUrl ] = useState(app.Url);
    const [ apiKey, setApiKey ] = useState('');
    const [ check, setCheck ] = useState<AppCheck>();
    const [ isBusy, setIsBusy ] = useState(false);
    const isSaved = !!app.Url && app.HasApiKey;
    const isConnected = isSaved && check?.State === 'Connected';

    // Show whether what is saved still works
    useEffect(() => {
        if (!api || !isSaved) return;
        checkApp(api, kind, { Url: app.Url }).then(setCheck, () => setCheck({ State: 'Error' }));
    }, [ api, app.Url, isSaved, kind ]);

    const run = useCallback(async (action: () => Promise<void>) => {
        setIsBusy(true);
        try {
            await action();
        } catch (err) {
            console.error('[ConnectedApps] failed', err);
            setCheck({ State: 'Error' });
        } finally {
            setIsBusy(false);
        }
    }, []);

    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        void run(async () => {
            if (!api) return;
            const result = await checkApp(api, kind, { Url: url, ApiKey: apiKey });
            setCheck(result);
            if (result.State !== 'Connected') return;
            const defaults = pickDefaults(result);
            await saveApp(api, kind, {
                Url: url,
                ApiKey: apiKey || undefined,
                QualityProfileId: app.QualityProfileId ?? defaults.QualityProfileId,
                RootFolder: app.RootFolder ?? defaults.RootFolder
            });
            setApiKey('');
        });
    }, [ api, apiKey, app.QualityProfileId, app.RootFolder, kind, run, url ]);

    const onDisconnect = useCallback(() => {
        void run(async () => {
            if (!api) return;
            await saveApp(api, kind, { Url: '', QualityProfileId: null, RootFolder: null });
            setCheck(undefined);
            setUrl('');
        });
    }, [ api, kind, run ]);

    const onUrlChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setUrl(e.target.value), []);
    const onKeyChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setApiKey(e.target.value), []);
    const onProfileChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        void run(async () => {
            if (api) await saveApp(api, kind, { QualityProfileId: Number(e.target.value) });
        });
    }, [ api, kind, run ]);
    const onFolderChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        void run(async () => {
            if (api) await saveApp(api, kind, { RootFolder: e.target.value });
        });
    }, [ api, kind, run ]);

    const id = `connect${kind}`;
    return (
        <Paper component='form' onSubmit={onSubmit} aria-labelledby={id} sx={{ p: 2.5 }}>
            <Stack spacing={2}>
                <Box>
                    <Stack direction='row' spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                        <Typography id={id} variant='h2' sx={{ m: 0 }}>{kind}</Typography>
                        {isConnected && (
                            <Stack direction='row' spacing={0.75} role='status' sx={{ alignItems: 'center', color: 'success.main' }}>
                                <CheckCircle fontSize='small' />
                                <Typography>{globalize.translate('ConnectedAppsConnected', check.Version || '')}</Typography>
                            </Stack>
                        )}
                    </Stack>
                    <Typography color='textSecondary'>{globalize.translate(`ConnectedApps${kind}Help`)}</Typography>
                </Box>
                {check && check.State !== 'Connected' && (
                    <Alert severity='warning'>{globalize.translate(`ConnectedAppsState${check.State}`, kind)}</Alert>
                )}
                <TextField
                    label={globalize.translate('ConnectedAppsAddress')}
                    placeholder={`http://192.168.1.10:${PORTS[kind]}`}
                    value={url}
                    onChange={onUrlChange}
                    helperText={globalize.translate('ConnectedAppsAddressHelp', kind)}
                    autoComplete='off'
                    inputMode='url'
                />
                <TextField
                    label={globalize.translate('ConnectedAppsKey')}
                    type='password'
                    value={apiKey}
                    onChange={onKeyChange}
                    placeholder={isSaved ? globalize.translate('ConnectedAppsKeySaved') : ''}
                    helperText={globalize.translate('ConnectedAppsKeyHelp', kind)}
                    autoComplete='new-password'
                    slotProps={{ inputLabel: { shrink: true } }}
                />
                <Stack direction='row' spacing={1}>
                    <Button type='submit' disabled={isBusy} sx={{ minHeight: 44 }}>{globalize.translate(isSaved ? 'ConnectedAppsCheck' : 'ConnectedAppsConnect')}</Button>
                    {isSaved && <Button variant='text' color='inherit' disabled={isBusy} onClick={onDisconnect} sx={{ minHeight: 44 }}>{globalize.translate('ConnectedAppsDisconnect')}</Button>}
                </Stack>
                {isConnected && kind !== 'Bazarr' && (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                        <TextField select fullWidth label={globalize.translate('ConnectedAppsQuality')} value={app.QualityProfileId ?? ''} onChange={onProfileChange} disabled={isBusy}>
                            {(check.QualityProfiles || []).map(i => <MenuItem key={i.Id} value={i.Id}>{i.Name}</MenuItem>)}
                        </TextField>
                        <TextField select fullWidth label={globalize.translate('ConnectedAppsFolder')} value={app.RootFolder ?? ''} onChange={onFolderChange} disabled={isBusy}>
                            {(check.RootFolders || []).map(i => <MenuItem key={i} value={i}>{i}</MenuItem>)}
                        </TextField>
                    </Stack>
                )}
            </Stack>
        </Paper>
    );
};

export default AppCard;
