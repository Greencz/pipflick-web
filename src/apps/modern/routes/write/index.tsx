import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { readWriteAddress } from '../../features/tv/write/phoneText';

const MAX_LENGTH = 2000;

/** On the phone, after it scanned the code beside a field on the TV: writes there. */
const Write: FC = () => {
    const { __legacyApiClient__: apiClient } = useApi();
    const [ params ] = useSearchParams();
    const { sessionId, name } = readWriteAddress(params);
    const [ text, setText ] = useState('');
    const [ state, setState ] = useState<'writing' | 'sending' | 'sent' | 'failed'>('writing');
    const input = useRef<HTMLInputElement>(null);

    // The page is for this one thing
    useEffect(() => input.current?.focus(), []);
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setText(e.target.value);
        setState('writing');
    }, []);
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        if (!apiClient || !text.trim()) return;
        setState('sending');
        apiClient.ajax({
            type: 'POST',
            url: apiClient.getUrl(`Sessions/${encodeURIComponent(sessionId)}/Command`),
            data: JSON.stringify({ Name: 'SendString', Arguments: { String: text.trim() } }),
            contentType: 'application/json'
        }).then(() => {
            setState('sent');
            setText('');
            input.current?.focus();
        }).catch((err: unknown) => {
            console.error('[Write] could not send it to the TV', err);
            setState('failed');
        });
    }, [ apiClient, sessionId, text ]);

    return (
        <Page id='writePage' title={globalize.translate('TvWriteTitle')} className='mainAnimatedPage libraryPage noSecondaryNavPage'>
            <Stack component='form' spacing={2} onSubmit={onSubmit} sx={{ maxWidth: 480, mx: 'auto', px: 2, pt: 3 }}>
                <Typography variant='h1' sx={{ fontSize: '1.7rem', fontWeight: 800 }}>{globalize.translate('TvWriteTitle')}</Typography>
                <TextField
                    inputRef={input}
                    label={name || globalize.translate('TvWriteField')}
                    value={text}
                    onChange={onChange}
                    fullWidth
                    autoComplete='off'
                    slotProps={{ htmlInput: { maxLength: MAX_LENGTH, enterKeyHint: 'send' } }}
                />
                <Button type='submit' variant='contained' size='large' disabled={!text.trim() || state === 'sending' || !sessionId} sx={{ minHeight: 56, fontSize: '1.1rem' }}>
                    {globalize.translate('TvWriteSend')}
                </Button>
                <div role='status'>
                    {state === 'sent' && <Alert severity='success'>{globalize.translate('TvWriteSent')}</Alert>}
                    {state === 'failed' && <Alert severity='error'>{globalize.translate('TvWriteFailed')}</Alert>}
                </div>
            </Stack>
        </Page>
    );
};

export default Write;
