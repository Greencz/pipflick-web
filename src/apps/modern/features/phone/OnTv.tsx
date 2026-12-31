import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { getTypedAddress, TYPED_APP_PATH } from './appLink';

/** Large, because somebody reads it here and types it over there. */
const Address: FC<{ path?: string }> = ({ path }) => (
    <Typography component='div' sx={{ my: 1, fontSize: '1.15rem', fontWeight: 700, overflowWrap: 'anywhere', color: 'primary.light', userSelect: 'all' }}>
        {getTypedAddress(window.location.href, path)}
    </Typography>
);

const Kind: FC<{ name: string, children: React.ReactNode }> = ({ name, children }) => (
    <Paper variant='outlined' sx={{ p: 2, borderRadius: 3 }}>
        <Typography variant='h3' sx={{ mb: 1, fontSize: '1rem', fontWeight: 700 }}>{globalize.translate(name)}</Typography>
        {children}
    </Paper>
);

/** How PipFlick gets onto a TV. */
const OnTv: FC<{ hasApp: boolean }> = ({ hasApp }) => (
    <Stack component='section' aria-labelledby='onTv' spacing={2} sx={{ width: '100%', maxWidth: 480, pt: 2, textAlign: 'start' }}>
        <Typography id='onTv' variant='h2' sx={{ fontSize: '1.35rem', fontWeight: 800, textAlign: 'center' }}>{globalize.translate('PhoneTv')}</Typography>
        {hasApp && (
            <Kind name='PhoneTvAndroid'>
                <Stack component='ol' spacing={1} sx={{ m: 0, pl: 3 }}>
                    <Typography component='li'>{globalize.translate('PhoneTvStep1')}</Typography>
                    <Typography component='li'>{globalize.translate('PhoneTvStep2')}<Address path={TYPED_APP_PATH} /></Typography>
                    <Typography component='li'>{globalize.translate('PhoneTvStep3')}</Typography>
                    <Typography component='li'>{globalize.translate('PhoneTvStep4')}<Address /></Typography>
                </Stack>
            </Kind>
        )}
        <Kind name='PhoneTvOther'>
            <Typography>{globalize.translate('PhoneTvBrowser')}</Typography>
            <Address />
        </Kind>
    </Stack>
);

export default OnTv;
