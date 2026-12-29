import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';
import { Link } from 'react-router-dom';

import { useConnectedApps } from 'apps/dashboard/features/connectedApps/api';
import HealthCard from 'apps/dashboard/features/connectedApps/HealthCard';
import { SummaryNote, useSummary } from 'apps/dashboard/features/connectedApps/steps/ResultStep';
import { APP_KINDS, type ConnectedApps } from 'apps/dashboard/features/connectedApps/types';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import globalize from 'lib/globalize';

const Overview: FC<{ apps: ConnectedApps }> = ({ apps }) => {
    const { used, isLooking, troubled, onCheck } = useSummary(apps);
    const onAgain = useCallback(() => onCheck(), [ onCheck ]);
    const isInTheMiddle = apps.SetupStep !== 'Start' && apps.SetupStep !== 'Done';
    return (
        <Stack spacing={3}>
            {/* "Everything works" would say that nothing is left to do */}
            {isInTheMiddle && <Alert severity='info'>{globalize.translate('ConnectedAppsInTheMiddle')}</Alert>}
            {(!isInTheMiddle || troubled.length > 0) && <SummaryNote used={used} isLooking={isLooking} troubled={troubled} />}
            <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
                <Button component={Link} to={`/dashboard/apps/setup?step=${isInTheMiddle ? apps.SetupStep : 'Start'}`} variant={used.length && !isInTheMiddle ? 'outlined' : 'contained'} color={used.length && !isInTheMiddle ? 'inherit' : 'primary'} sx={{ minHeight: 48 }}>
                    {globalize.translate(isInTheMiddle ? 'ConnectedAppsGoOn' : 'ConnectedAppsStepByStep')}
                </Button>
                {used.length > 0 && <Button variant='outlined' color='inherit' disabled={isLooking} onClick={onAgain} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsCheck')}</Button>}
            </Stack>
            {APP_KINDS.map(kind => <HealthCard key={kind} kind={kind} app={apps[kind]} canDisconnect />)}
        </Stack>
    );
};

/** What the apps that get films, series and subtitles are up to, and the way to connect them. */
export const Component = () => {
    const { data: apps, isPending } = useConnectedApps();

    if (isPending) return <Loading />;

    return (
        <Page id='connectedAppsPage' title={globalize.translate('ConnectedAppsTitle')} className='mainAnimatedPage type-interior'>
            <Box className='content-primary' sx={{ maxWidth: '52em' }}>
                <Stack spacing={3} sx={{ pt: 2 }}>
                    <div>
                        <Typography variant='h1' sx={{ mt: 0, mb: 1 }}>{globalize.translate('ConnectedAppsTitle')}</Typography>
                        <Typography>{globalize.translate('ConnectedAppsHelp')}</Typography>
                    </div>
                    {apps ? <Overview apps={apps} /> : <Alert severity='error'>{globalize.translate('ConnectedAppsLoadError')}</Alert>}
                </Stack>
            </Box>
        </Page>
    );
};

Component.displayName = 'ConnectedAppsPage';
