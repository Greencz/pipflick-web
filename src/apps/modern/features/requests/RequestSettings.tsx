import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { saveRequestSettings, useRequests, useRequestSettings } from './api';
import { getQualityHelp, getQualityName, QUALITIES } from './quality';
import type { Disk, MediaQuality } from './types';
import { formatSpace, getErrorText } from './utils';

const MAX_GIGABYTES = 100000;

/** "Films: 840 GB free, 12 GB still coming" */
const getDiskText = ({ App, FreeBytes, ComingBytes, IsAnswering }: Disk) => {
    const what = globalize.translate(App === 'Radarr' ? 'RequestFilms' : 'Series');
    if (!IsAnswering || typeof FreeBytes !== 'number') return globalize.translate('RequestDiskUnknown', what, App);
    return ComingBytes > 0 ? globalize.translate('RequestDiskComing', what, formatSpace(FreeBytes), formatSpace(ComingBytes)) : globalize.translate('RequestDisk', what, formatSpace(FreeBytes));
};

interface QualitiesProps {
    chosen: MediaQuality[]
    usual: MediaQuality
    isBusy: boolean
    onQuality: (quality: MediaQuality, isOn: boolean) => void
    onUsual: (event: ChangeEvent<HTMLInputElement>) => void
}

/** What people can choose from, and what they get when they don't care. */
const Qualities: FC<QualitiesProps> = ({ chosen, usual, isBusy, onQuality, onUsual }) => (
    <Stack component='fieldset' sx={{ m: 0, mb: 3, p: 0, border: 0 }}>
        <Typography component='legend' sx={{ p: 0, fontWeight: 600 }}>{globalize.translate('QualitiesOffered')}</Typography>
        <Typography variant='body2' sx={{ mb: 1, color: 'text.secondary' }}>{globalize.translate('QualitiesOfferedHelp')}</Typography>
        {QUALITIES.map(quality => (
            <FormControlLabel
                key={quality}
                // The last one stays, because there has to be something to get
                // eslint-disable-next-line react/jsx-no-bind
                control={<Checkbox checked={chosen.includes(quality)} disabled={isBusy || (chosen.length === 1 && chosen[0] === quality)} onChange={(_, isOn) => onQuality(quality, isOn)} />}
                label={`${getQualityName(quality)} · ${getQualityHelp(quality)}`}
                sx={{ minHeight: 44 }}
            />
        ))}
        <TextField select label={globalize.translate('QualityUsual')} value={usual} disabled={isBusy} onChange={onUsual} sx={{ mt: 1.5, maxWidth: '20em' }}>
            {chosen.map(quality => <MenuItem key={quality} value={quality}>{getQualityName(quality)}</MenuItem>)}
        </TextField>
    </Stack>
);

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
    const onQuality = useCallback((quality: MediaQuality, isOn: boolean) => {
        const before = settings?.Qualities ?? [];
        const next = QUALITIES.filter(i => i === quality ? isOn : before.includes(i));
        // The usual one has to be among them
        save({ Qualities: next, UsualQuality: next.includes(settings!.UsualQuality) ? settings!.UsualQuality : next[0] });
    }, [ save, settings ]);
    const onUsual = useCallback((event: ChangeEvent<HTMLInputElement>) => save({ UsualQuality: event.target.value as MediaQuality }), [ save ]);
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
            <Qualities chosen={settings.Qualities} usual={settings.UsualQuality} isBusy={isBusy} onQuality={onQuality} onUsual={onUsual} />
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
