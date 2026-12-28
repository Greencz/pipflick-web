import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import type { Theme } from '@mui/material/styles';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { saveNoticeSettings, useNoticeSettings } from './api';
import { NOTICE_KINDS, type NoticeChoice, type NoticeSettings } from './types';

const COLUMN = { width: 76, flexShrink: 0, display: 'flex', justifyContent: 'center', textAlign: 'center' } as const;
const TITLE = { mb: 0.5, fontSize: '1.1rem', color: 'text.secondary' } as const;
/** The clock in the field has to be seen on a dark page. */
const TIME = { width: '8.5em', '& input': { colorScheme: (theme: Theme) => theme.palette.mode } } as const;
const HELP = { mb: 1.5, color: 'text.secondary' } as const;

interface ChoiceRowProps {
    choice: NoticeChoice
    onChange: (choice: NoticeChoice) => void
}

const ChoiceRow: FC<ChoiceRowProps> = ({ choice, onChange }) => {
    const onBell = useCallback((_: ChangeEvent, isOn: boolean) => onChange({ ...choice, Bell: isOn }), [ choice, onChange ]);
    const onPhone = useCallback((_: ChangeEvent, isOn: boolean) => onChange({ ...choice, Phone: isOn }), [ choice, onChange ]);
    const name = globalize.translate(`NoticeKind${choice.Kind}`);
    return (
        <Stack component='li' direction='row' sx={{ alignItems: 'center', minHeight: 52 }}>
            <Typography sx={{ flexGrow: 1, minWidth: 0 }}>{name}</Typography>
            <Box sx={COLUMN}><Switch checked={choice.Bell} onChange={onBell} slotProps={{ input: { 'aria-label': `${name}: ${globalize.translate('NoticeBell')}` } }} /></Box>
            <Box sx={COLUMN}><Switch checked={choice.Phone} onChange={onPhone} slotProps={{ input: { 'aria-label': `${name}: ${globalize.translate('NoticeOnDevices')}` } }} /></Box>
        </Stack>
    );
};

/** What somebody wants to hear about, where, and when not. */
const NoticeChoices: FC = () => {
    const { api, user } = useApi();
    const { data: settings, isError } = useNoticeSettings();
    const [ typed, setTyped ] = useState<{ from?: string, to?: string }>({});
    const [ message, setMessage ] = useState<{ key: string, isError: boolean }>();

    const save = useCallback((changes: Partial<NoticeSettings>) => {
        if (!api || !user?.Id || !settings) return;
        setMessage(undefined);
        saveNoticeSettings(api, user.Id, { ...settings, ...changes }).then(() => {
            setMessage({ key: 'SettingsSaved', isError: false });
        }).catch((err: unknown) => {
            console.error('[Notifications] could not save', err);
            setMessage({ key: 'SocialFailed', isError: true });
        });
    }, [ api, settings, user?.Id ]);

    const onChoice = useCallback((choice: NoticeChoice) => save({ Choices: settings!.Choices.map(i => i.Kind === choice.Kind ? choice : i) }), [ save, settings ]);
    const onChatText = useCallback((_: ChangeEvent, isOn: boolean) => save({ ShowsChatText: isOn }), [ save ]);
    const onQuiet = useCallback((_: ChangeEvent, isOn: boolean) => save({ HasQuietHours: isOn }), [ save ]);
    const onDisturb = useCallback((_: ChangeEvent, isOn: boolean) => save({ GroupsMayDisturb: isOn }), [ save ]);
    const onFrom = useCallback((event: ChangeEvent<HTMLInputElement>) => setTyped(i => ({ ...i, from: event.target.value })), []);
    const onTo = useCallback((event: ChangeEvent<HTMLInputElement>) => setTyped(i => ({ ...i, to: event.target.value })), []);

    const from = typed.from ?? settings?.QuietFrom.slice(0, 5) ?? '';
    const to = typed.to ?? settings?.QuietTo.slice(0, 5) ?? '';
    const isChanged = !!settings && !!from && !!to && (from !== settings.QuietFrom.slice(0, 5) || to !== settings.QuietTo.slice(0, 5));
    const onTimes = useCallback((event: FormEvent) => {
        event.preventDefault();
        if (isChanged) save({ QuietFrom: `${from}:00`, QuietTo: `${to}:00` });
        setTyped({});
    }, [ from, isChanged, save, to ]);

    if (isError) return <Alert severity='error'>{globalize.translate('RequestSettingsFailed')}</Alert>;
    if (!settings) return null;

    return (
        <>
            <Stack component='section' aria-labelledby='notice-what-title' sx={{ mb: 5 }}>
                <Typography id='notice-what-title' variant='h2' sx={TITLE}>{globalize.translate('NoticeWhat')}</Typography>
                <Typography variant='body2' sx={HELP}>{globalize.translate('NoticeWhatHelp')}</Typography>
                <Stack direction='row' aria-hidden sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                    <Box sx={{ flexGrow: 1 }} />
                    <Box sx={COLUMN}>{globalize.translate('NoticeBell')}</Box>
                    <Box sx={COLUMN}>{globalize.translate('NoticeOnDevices')}</Box>
                </Stack>
                <Stack component='ul' sx={{ m: 0, p: 0, listStyle: 'none' }}>
                    {NOTICE_KINDS.map(kind => settings.Choices.find(i => i.Kind === kind)).map(choice => (
                        choice && <ChoiceRow key={choice.Kind} choice={choice} onChange={onChoice} />
                    ))}
                </Stack>
                <FormControlLabel control={<Switch checked={settings.ShowsChatText} onChange={onChatText} />} label={globalize.translate('NoticeChatText')} sx={{ mt: 1, minHeight: 48 }} />
            </Stack>
            <Stack component='section' aria-labelledby='notice-quiet-title' sx={{ mb: 3 }}>
                <Typography id='notice-quiet-title' variant='h2' sx={TITLE}>{globalize.translate('NoticeQuiet')}</Typography>
                <FormControlLabel control={<Switch checked={settings.HasQuietHours} onChange={onQuiet} />} label={globalize.translate('NoticeQuietOn')} sx={{ minHeight: 48 }} />
                <Typography variant='body2' sx={HELP}>{globalize.translate('NoticeQuietHelp')}</Typography>
                {settings.HasQuietHours && (
                    <>
                        <Stack component='form' direction='row' spacing={1.5} useFlexGap onSubmit={onTimes} sx={{ flexWrap: 'wrap', alignItems: 'center', my: 1 }}>
                            <TextField type='time' label={globalize.translate('NoticeQuietFrom')} value={from} onChange={onFrom} slotProps={{ inputLabel: { shrink: true } }} sx={TIME} />
                            <TextField type='time' label={globalize.translate('NoticeQuietTo')} value={to} onChange={onTo} slotProps={{ inputLabel: { shrink: true } }} sx={TIME} />
                            <Button type='submit' variant='contained' disabled={!isChanged} sx={{ minHeight: 48 }}>{globalize.translate('Save')}</Button>
                        </Stack>
                        <FormControlLabel control={<Switch checked={settings.GroupsMayDisturb} onChange={onDisturb} />} label={globalize.translate('NoticeGroupsDisturb')} sx={{ minHeight: 48 }} />
                    </>
                )}
            </Stack>
            <div role='status'>
                {message && <Alert severity={message.isError ? 'error' : 'success'}>{globalize.translate(message.key)}</Alert>}
            </div>
        </>
    );
};

export default NoticeChoices;
