import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React from 'react';

import { APP_KINDS, useConnectedApps } from 'apps/dashboard/features/connectedApps/api';
import AppCard from 'apps/dashboard/features/connectedApps/AppCard';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import globalize from 'lib/globalize';

/** One page to connect the apps that get films, series and subtitles. */
export const Component = () => {
    const { data: apps, isPending } = useConnectedApps();

    if (isPending) return <Loading />;

    return (
        <Page id='connectedAppsPage' title={globalize.translate('ConnectedAppsTitle')} className='mainAnimatedPage type-interior'>
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Box>
                        <Typography variant='h1'>{globalize.translate('ConnectedAppsTitle')}</Typography>
                        <Typography>{globalize.translate('ConnectedAppsHelp')}</Typography>
                    </Box>
                    {apps ? APP_KINDS.map(kind => <AppCard key={kind} kind={kind} app={apps[kind]} />) : (
                        <Alert severity='error'>{globalize.translate('ConnectedAppsLoadError')}</Alert>
                    )}
                </Stack>
            </Box>
        </Page>
    );
};

Component.displayName = 'ConnectedAppsPage';
