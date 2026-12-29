import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { saveRequestSettings, useRequests, useRequestSettings } from './api';
import QualityOptions from './QualityOptions';
import type { Disk } from './types';
import { formatSpace, getErrorText } from './utils';

const MAX_GIGABYTES = 100000;

/** "Films: 840 GB free, 12 GB still coming" */
const getDiskText = ({ App, FreeBytes, ComingBytes, IsAnswering }: Disk) => {
    const what = globalize.translate(App === 'Radarr' ? 'RequestFilms' : 'Series');
    if (!IsAnswering || typeof FreeBytes !== 'number') return globalize.translate('RequestDiskUnknown', what, App);
    return ComingBytes > 0 ? globalize.translate('RequestDiskComing', what, formatSpace(FreeBytes), formatSpace(ComingBytes)) : globalize.translate('RequestDisk', what, formatSpace(FreeBytes));
};

/** Whether friends have to wait for a yes, and how much room is kept free. For administrators. */
const RequestSettings: FC = () => {
    const { api } = useApi();
    const { data: settings, isError } = useRequestSettings(true);
    const { data: requests } = useRequests();
    const [ typed, setTyped ] = useState<string>();
    const [ message, setMessage ] = useState<{ text: string, isError: boolean }>();
    const [ isBusy, setIsBusy ] = useState(false);

    const keepFree = typed ?? String(settings?.KeepFreeGigabytes ?? '');
    const number = Number(keepFree);
    const isValid = /^\d+$/.test(keepFree.trim()) && number <= MAX_GIGABYTES;

    const isSomebodyWaiting = !!requests?.Items.some(i => i.State === 'Waiting' && i.Problem !== 'NoSpace');

    const save = useCallback((changed: Partial<NonNullable<typeof settings>>) => {
        if (!api || !settings) return;
        const next = { ...settings, ...changed };
        // Turning the question off is the answer to those who asked already
        const text = globalize.translate(settings.NeedsApproval && !next.NeedsApproval && isSomebodyWaiting ? 'RequestSettingsSavedStarting' : 'SettingsSaved');
        setIsBusy(true);
        setMessage(undefined);
        saveRequestSettings(api, next).then(() => {
            setTyped(undefined);
            setMessage({ text, isError: false });
        }).catch((err: unknown) => {
            console.error('[RequestSettings] could not save', err);
            setMessage({ text: getErrorText(err), isError: true });
        }).finally(() => setIsBusy(false));
    }, [ api, isSomebodyWaiting, settings ]);
    const onApproval = useCallback((_: ChangeEvent, isOn: boolean) => save({ NeedsApproval: isOn }), [ save ]);
    const onType = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setTyped(event.target.value);
        setMessage(undefined);
    }, []);
    const onSubmit = useCallback((event: FormEvent) => {
        event.preventDefault();
        if (isValid) save({ KeepFreeGigabytes: number });
    }, [ isValid, number, save ]);

    if (isError) return <Alert severity='warning' sx={{ mb: 4 }}>{globalize.translate('RequestSettingsFailed')}</Alert>;
    if (!settings) return null;

    const isFull = settings.Disks.some(i => i.IsNearlyFull);
    return (
        <Stack component='section' aria-labelledby='request-settings-title' sx={{ mt: 5 }}>
            <Typography id='request-settings-title' variant='h2' sx={{ mb: 0.5, fontSize: '1.1rem', color: 'text.secondary' }}>{globalize.translate('RequestSettings')}</Typography>
            <FormControlLabel control={<Switch checked={settings.NeedsApproval} disabled={isBusy} onChange={onApproval} />} label={globalize.translate('RequestAskMeFirst')} sx={{ minHeight: 48 }} />
            <Typography variant='body2' sx={{ mb: 2.5, color: 'text.secondary' }}>{globalize.translate(settings.NeedsApproval ? 'RequestAskMeFirstOn' : 'RequestAskMeFirstOff')}</Typography>
            <QualityOptions Qualities={settings.Qualities} UsualQuality={settings.UsualQuality} sizes={settings.Sizes} isBusy={isBusy} onChange={save} />
            <Stack component='form' direction='row' spacing={1.5} onSubmit={onSubmit} sx={{ alignItems: 'flex-start' }}>
                <TextField
                    label={globalize.translate('RequestKeepFree')}
                    value={keepFree}
                    onChange={onType}
                    error={!isValid}
                    helperText={globalize.translate('RequestKeepFreeHelp')}
                    slotProps={{ htmlInput: { inputMode: 'numeric' }, input: { endAdornment: <InputAdornment position='end'>GB</InputAdornment> } }}
                    sx={{ maxWidth: '20em' }}
                />
                <Button type='submit' variant='contained' disabled={isBusy || !isValid || number === settings.KeepFreeGigabytes} sx={{ minHeight: 48 }}>{globalize.translate('Save')}</Button>
            </Stack>
            <div role='status'>
                {message && <Alert severity={message.isError ? 'error' : 'success'} sx={{ mt: 2 }}>{message.text}</Alert>}
            </div>
            <Stack component='ul' sx={{ m: 0, mt: 2, p: 0, listStyle: 'none' }}>
                {settings.Disks.map(disk => <Typography component='li' key={disk.App} variant='body2' sx={{ color: disk.IsNearlyFull ? 'warning.light' : 'text.secondary' }}>{getDiskText(disk)}</Typography>)}
            </Stack>
            {isFull && <Alert severity='warning' sx={{ mt: 2 }}>{globalize.translate('RequestDiskFull')}</Alert>}
        </Stack>
    );
};

export default RequestSettings;
