import Download from '@mui/icons-material/Download';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { QRCodeSVG } from 'qrcode.react';
import React, { type FC } from 'react';
import { useSearchParams } from 'react-router-dom';

import BrandMark from 'branding/BrandMark';
import globalize from 'lib/globalize';

import { useOfferedApp, useServerApi } from './api';
import { APP_PATH, getPageAddress, MISSING_PARAM } from './appLink';
import OnTv from './OnTv';
import OpenInApp, { isAndroid } from './OpenInApp';

const MEGABYTE = 1024 * 1024;
const QR_SIZE = 232;
const QR_EDGE = 4;

const STEPS = [ 'PhoneAppStep1', 'PhoneAppStep2', 'PhoneAppGoogle', 'PhoneAppStep3' ];

/** The button on an Android phone, and a code for that phone everywhere else. */
const GetTheApp: FC = () => {
    const api = useServerApi();
    const { data: app, isError } = useOfferedApp();
    const [ params ] = useSearchParams();

    if (isError) return <Alert severity='error'>{globalize.translate('PhoneAppFailed')}</Alert>;
    if (app === undefined) return <CircularProgress aria-label={globalize.translate('PhoneApp')} />;

    return (
        <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center' }}>
            <BrandMark size={112} />
            <Typography variant='h1' sx={{ fontSize: '1.8rem', fontWeight: 800 }}>{globalize.translate('PhoneApp')}</Typography>
            {params.has(MISSING_PARAM) && app && <Alert severity='info'>{globalize.translate('PhoneAppMissing')}</Alert>}
            {!app && <Alert severity='info'>{globalize.translate('PhoneAppNone')}</Alert>}
            {app && (
                <>
                    <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('PhoneAppWhy')}</Typography>
                    {isAndroid() ? (
                        <>
                            <Button variant='contained' size='large' startIcon={<Download />} href={`${api?.basePath ?? ''}/PhoneApp/File`} sx={{ minWidth: 260, minHeight: 60, fontSize: '1.15rem', borderRadius: 4 }}>
                                {globalize.translate('PhoneAppGet', Math.ceil(app.Size / MEGABYTE))}
                            </Button>
                            <Stack component='ol' spacing={1} sx={{ m: 0, pl: 3, textAlign: 'start' }}>
                                {STEPS.map(step => <Typography key={step} component='li'>{globalize.translate(step)}</Typography>)}
                            </Stack>
                            <OpenInApp page={getPageAddress(window.location.href, '/home')} sx={{ minWidth: 260 }} />
                        </>
                    ) : (
                        <>
                            <Box sx={{ lineHeight: 0, borderRadius: 2, overflow: 'hidden', bgcolor: '#fff' }}>
                                <QRCodeSVG value={getPageAddress(window.location.href, APP_PATH)} size={QR_SIZE} marginSize={QR_EDGE} level='M' role='img' aria-label={globalize.translate('PhoneAppQr')} />
                            </Box>
                            <Typography>{globalize.translate('PhoneAppScan')}</Typography>
                        </>
                    )}
                    <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('PhoneAppVersion', app.Version)}</Typography>
                </>
            )}
            {!isAndroid() && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('PhoneAppIphone')}</Typography>}
            <OnTv hasApp={!!app} />
        </Stack>
    );
};

export default GetTheApp;
