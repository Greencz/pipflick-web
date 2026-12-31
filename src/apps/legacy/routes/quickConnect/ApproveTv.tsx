import { getAuthenticationApi } from '@jellyfin/sdk/lib/utils/api/authentication-api';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { formatCode } from 'apps/modern/features/tv/signIn/quickConnect';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

interface ApproveTvProps {
    code: string
    /** Only for whoever may sign in other people. */
    onOther?: () => void
}

/** What the phone shows after it scanned the code of a TV: one question. A link alone never signs anybody in. */
const ApproveTv: FC<ApproveTvProps> = ({ code, onOther }) => {
    const { api, user } = useApi();
    const [ state, setState ] = useState<'asking' | 'sending' | 'done' | 'failed'>('asking');

    const onYes = useCallback(() => {
        if (!api) return;
        setState('sending');
        getAuthenticationApi(api).authorizeQuickConnect({ code, userId: user?.Id })
            .then(() => setState('done'))
            .catch(() => setState('failed'));
    }, [ api, code, user?.Id ]);

    if (state === 'done') {
        return (
            <Stack spacing={3} sx={{ maxWidth: 440, mx: 'auto', pt: 4 }}>
                <Alert severity='success' sx={{ fontSize: '1.1rem' }}>{globalize.translate('TvApproveDone')}</Alert>
                <Button variant='text' component={Link} to='/home' size='large' sx={{ minHeight: 48 }}>{globalize.translate('GoHome')}</Button>
            </Stack>
        );
    }

    return (
        <Stack spacing={2.5} sx={{ maxWidth: 440, mx: 'auto', pt: 2, textAlign: 'center' }}>
            <Typography variant='h1' sx={{ fontSize: '1.8rem', fontWeight: 800 }}>{globalize.translate('TvApproveTitle')}</Typography>
            <Typography>{globalize.translate('TvApproveCheck')}</Typography>
            <Typography component='p' sx={{ color: '#ffe6a8', fontSize: '3rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', letterSpacing: '0.08em', lineHeight: 1.1 }}>
                {formatCode(code)}
            </Typography>
            <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('TvApproveCareful')}</Typography>
            {state === 'failed' && <Alert severity='error' sx={{ textAlign: 'start' }}>{globalize.translate('TvApproveOld')}</Alert>}
            <Button variant='contained' size='large' onClick={onYes} disabled={state === 'sending'} sx={{ minHeight: 56, fontSize: '1.1rem' }}>
                {globalize.translate('TvApproveYes')}
            </Button>
            <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('TvApproveAs', user?.Name ?? '')}</Typography>
            <Button variant='text' component={Link} to='/home' size='large' sx={{ minHeight: 48 }}>{globalize.translate('TvApproveNo')}</Button>
            {onOther && <Button variant='text' size='large' onClick={onOther} sx={{ minHeight: 48 }}>{globalize.translate('TvApproveOther')}</Button>}
        </Stack>
    );
};

export default ApproveTv;
