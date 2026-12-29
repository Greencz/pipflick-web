import ContentCopy from '@mui/icons-material/ContentCopy';
import Send from '@mui/icons-material/Send';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { QRCodeSVG } from 'qrcode.react';
import React, { type FC, type FocusEvent, useCallback, useRef, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { copy } from 'scripts/clipboard';

import { getInvitationAddress, getReach } from './address';

type Outcome = 'Copied' | 'CopyFailed' | 'ShareFailed';

/** Cameras need the empty edge, and black on white whatever the page looks like. */
const QR_SIZE = 232;
const QR_EDGE = 4;

const onFocus = (e: FocusEvent<HTMLInputElement>) => e.target.select();

/** The ways to hand an invitation over: a QR code for the same room, and the address for everybody else. */
const ShareInvitation: FC<{ code: string }> = ({ code }) => {
    const { api } = useApi();
    const field = useRef<HTMLInputElement>(null);
    const [ outcome, setOutcome ] = useState<Outcome>();
    const address = getInvitationAddress(code, window.location.href, api?.basePath ?? '');
    const reach = getReach(address);

    const onCopy = useCallback(() => {
        copy(address).then(() => setOutcome('Copied')).catch(() => {
            setOutcome('CopyFailed');
            // Then it takes one key, or one press on the phone
            field.current?.focus();
            field.current?.select();
        });
    }, [ address ]);
    const onShare = useCallback(() => {
        // eslint-disable-next-line compat/compat -- the button is only there with it
        navigator.share({ title: 'PipFlick', text: globalize.translate('InvitationShareText'), url: address }).catch((err: unknown) => {
            // They closed the sheet
            if ((err as DOMException).name === 'AbortError') return;
            console.warn('[Invitation] could not open the share sheet', (err as DOMException).name);
            setOutcome('ShareFailed');
        });
    }, [ address ]);

    // Only where the page came over https
    // eslint-disable-next-line compat/compat -- checked here
    const canShare = typeof navigator.share === 'function';

    return (
        <Stack spacing={2}>
            {reach !== 'Everywhere' && <Alert severity='warning'>{globalize.translate(`InvitationOnly${reach}`)}</Alert>}
            <Box sx={{ alignSelf: 'center', p: 0, lineHeight: 0, borderRadius: 2, overflow: 'hidden', bgcolor: '#fff' }}>
                <QRCodeSVG value={address} size={QR_SIZE} marginSize={QR_EDGE} level='M' role='img' aria-label={globalize.translate('InvitationQr')} />
            </Box>
            <Typography variant='body2' sx={{ color: 'text.secondary', textAlign: 'center' }}>{globalize.translate('InvitationQrHelp')}</Typography>
            <TextField
                fullWidth
                label={globalize.translate('InvitationAddress')}
                value={address}
                onFocus={onFocus}
                inputRef={field}
                slotProps={{ htmlInput: { readOnly: true } }}
            />
            <Stack direction='row' spacing={1}>
                <Button variant='contained' size='large' startIcon={<ContentCopy />} onClick={onCopy} sx={{ flex: 1, minHeight: 48 }}>
                    {globalize.translate('InvitationCopy')}
                </Button>
                {canShare && (
                    <Button variant='outlined' size='large' startIcon={<Send />} onClick={onShare} sx={{ flex: 1, minHeight: 48 }}>
                        {globalize.translate('InvitationShare')}
                    </Button>
                )}
            </Stack>
            <div role='status'>
                {outcome && <Alert severity={outcome === 'Copied' ? 'success' : 'warning'}>{globalize.translate(`Invitation${outcome}`)}</Alert>}
            </div>
        </Stack>
    );
};

export default ShareInvitation;
