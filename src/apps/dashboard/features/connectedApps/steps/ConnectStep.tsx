import OpenInNew from '@mui/icons-material/OpenInNew';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { checkApp, saveApp, useAppHealth } from '../api';
import { ProblemNotes, StateNote } from '../Notes';
import type { AppCheck, AppKind } from '../types';
import { getKeyPage, isAppSet, pickChoices, PORTS } from '../utils';

import StepTitle from './StepTitle';
import type { StepProps } from './types';

/** Where an app is, and its key. It is tried and saved with one press. */
const ConnectStep: FC<StepProps & { kind: AppKind }> = ({ apps, kind, onNext }) => {
    const { api } = useApi();
    const app = apps[kind];
    const isSaved = isAppSet(app);
    const { data: health, isFetching } = useAppHealth(kind, isSaved);
    const [ url, setUrl ] = useState(app.Url);
    const [ apiKey, setApiKey ] = useState('');
    const [ tried, setTried ] = useState<AppCheck>();
    const [ movedTo, setMovedTo ] = useState<string>();
    const [ isBusy, setIsBusy ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    const connect = useCallback(async (address: string) => {
        if (!api) return;
        setIsBusy(true);
        setHasFailed(false);
        setTried(undefined);
        setMovedTo(undefined);
        try {
            const result = await checkApp(api, kind, { Url: address, ApiKey: apiKey || undefined });
            if (result.State === 'Connected') {
                const better = result.BetterUrl ?? address;
                const saved = await saveApp(api, kind, { Url: better, ApiKey: apiKey || undefined, ...pickChoices(app, result, globalize.getCurrentLocale() ?? 'en') });
                setMovedTo(result.BetterUrl ?? undefined);
                setUrl(saved?.Url ?? better);
                setApiKey('');
            }
            setTried(result);
        } catch (err) {
            console.error('[ConnectedApps] could not connect', err);
            setHasFailed(true);
        } finally {
            setIsBusy(false);
        }
    }, [ api, apiKey, app, kind ]);

    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        void connect(url);
    }, [ connect, url ]);
    const onUse = useCallback((better: string) => {
        setUrl(better);
        void connect(better);
    }, [ connect ]);
    const onUrlChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setUrl(e.target.value), []);
    const onKeyChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setApiKey(e.target.value), []);

    // What was saved before counts until something else is typed
    const isChanged = url !== app.Url || !!apiKey;
    const check = tried ?? (isChanged ? undefined : health?.Check);
    const isLooking = isBusy || (isSaved && isFetching && !check);
    const isConnected = isSaved && !isChanged && check?.State === 'Connected';
    const keyPage = getKeyPage(url);
    return (
        <Stack component='form' spacing={3} onSubmit={onSubmit} noValidate>
            <StepTitle title={globalize.translate('ConnectedAppsConnectTitle', kind)} text={globalize.translate(`ConnectedApps${kind}Long`)} />
            <TextField
                label={globalize.translate('ConnectedAppsAddress')}
                placeholder={`http://192.168.1.10:${PORTS[kind]}`}
                value={url}
                onChange={onUrlChange}
                helperText={globalize.translate('ConnectedAppsAddressHelp', kind)}
                autoComplete='off'
                fullWidth
                slotProps={{ htmlInput: { inputMode: 'url', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }, inputLabel: { shrink: true } }}
            />
            <div>
                <TextField
                    label={globalize.translate('ConnectedAppsKey')}
                    type='password'
                    value={apiKey}
                    onChange={onKeyChange}
                    placeholder={isSaved ? globalize.translate('ConnectedAppsKeySaved') : ''}
                    autoComplete='new-password'
                    fullWidth
                    slotProps={{ inputLabel: { shrink: true } }}
                />
                <Typography sx={{ mt: 1.5, fontWeight: 600 }}>{globalize.translate('ConnectedAppsKeyWhere')}</Typography>
                <Stack component='ol' spacing={0.5} sx={{ m: 0, mt: 0.5, pl: 3, color: 'text.secondary' }}>
                    {[ 1, 2, 3 ].map(i => <li key={i}>{globalize.translate(`ConnectedAppsKeyWhere${i}`, kind)}</li>)}
                </Stack>
                {keyPage && (
                    <Button component='a' href={keyPage} target='_blank' rel='noopener noreferrer' variant='text' endIcon={<OpenInNew />} sx={{ minHeight: 44, mt: 0.5, ml: -1 }}>
                        {globalize.translate('ConnectedAppsKeyOpen', kind)}
                    </Button>
                )}
            </div>
            <Stack role='status' spacing={2} sx={{ '&:empty': { display: 'none' } }}>
                {isLooking && (
                    <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center' }}>
                        <CircularProgress size={22} aria-hidden />
                        <Typography>{globalize.translate('ConnectedAppsTrying', kind)}</Typography>
                    </Stack>
                )}
                {hasFailed && <Alert severity='error'>{globalize.translate('ConnectedAppsFailed')}</Alert>}
                {!isLooking && check && check.State !== 'Connected' && <StateNote kind={kind} check={check} onUse={onUse} />}
                {!isLooking && isConnected && (
                    <Alert severity='success'>
                        {globalize.translate('ConnectedAppsConnected', check.Version || '')}
                        {movedTo && <Typography variant='inherit' sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>{globalize.translate('ConnectedAppsCompleted', movedTo)}</Typography>}
                    </Alert>
                )}
                {!isLooking && isConnected && <ProblemNotes kind={kind} problems={check.Problems} />}
            </Stack>
            <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
                {isConnected && <Button key='next' onClick={onNext} sx={{ minHeight: 48 }}>{globalize.translate('Next')}</Button>}
                <Button key='connect' type='submit' variant={isConnected ? 'outlined' : 'contained'} color={isConnected ? 'inherit' : 'primary'} disabled={isLooking} sx={{ minHeight: 48 }}>
                    {globalize.translate(isSaved && !isChanged ? 'ConnectedAppsCheck' : 'ConnectedAppsConnect')}
                </Button>
                {!isConnected && <Button key='skip' variant='text' color='inherit' onClick={onNext} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsSkip')}</Button>}
            </Stack>
        </Stack>
    );
};

export default ConnectStep;
