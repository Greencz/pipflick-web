import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';
import { Link } from 'react-router-dom';

import globalize from 'lib/globalize';

import { APP_KINDS } from '../types';

import StepTitle from './StepTitle';
import type { StepProps } from './types';

/** What is about to happen, and what to have at hand. */
const StartStep: FC<StepProps> = ({ onNext }) => (
    <Stack spacing={3}>
        <StepTitle title={globalize.translate('ConnectedAppsStartTitle')} text={globalize.translate('ConnectedAppsStartText')} />
        <Paper sx={{ p: 2.5, borderRadius: 3 }}>
            <Stack component='dl' spacing={1.5} sx={{ m: 0 }}>
                {APP_KINDS.map(kind => (
                    <div key={kind}>
                        <Typography component='dt' sx={{ fontWeight: 600 }}>{kind}</Typography>
                        <Typography component='dd' sx={{ m: 0, color: 'text.secondary' }}>{globalize.translate(`ConnectedApps${kind}Help`)}</Typography>
                    </div>
                ))}
            </Stack>
        </Paper>
        <Typography>{globalize.translate('ConnectedAppsStartNeeds')}</Typography>
        <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
            <Button onClick={onNext} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsStart')}</Button>
            <Button component={Link} to='/home' variant='text' color='inherit' sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsLater')}</Button>
        </Stack>
    </Stack>
);

export default StartStep;
