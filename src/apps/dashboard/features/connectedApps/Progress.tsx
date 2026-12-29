import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import React, { type FC } from 'react';
import { Link } from 'react-router-dom';

import globalize from 'lib/globalize';

import type { ConnectedApps, SetupStep } from './types';
import { getStepApp, getSteps } from './utils';

const PARTS = [ 'Radarr', 'Sonarr', 'Quality', 'Bazarr', 'Result' ] as const;

const getPart = (step: SetupStep) => {
    if (step === 'Start') return undefined;
    return getStepApp(step) ?? (step === 'Quality' ? step : 'Result');
};

const getName = (part: typeof PARTS[number]) => {
    if (part === 'Result') return globalize.translate('ConnectedAppsPartResult');
    return part === 'Quality' ? globalize.translate('Quality') : part;
};

/** Where one is in the setup. Each part can be opened directly. */
const Progress: FC<{ step: SetupStep, apps: ConnectedApps }> = ({ step, apps }) => {
    const current = getPart(step);
    const steps = getSteps(apps);
    return (
        <Stack component='nav' direction='row' spacing={1} aria-label={globalize.translate('ConnectedAppsParts')} sx={{ mt: 2, mb: 3 }}>
            {PARTS.filter(part => steps.includes(part)).map(part => (
                <ButtonBase
                    key={part}
                    component={Link}
                    to={`/dashboard/apps/setup?step=${part}`}
                    aria-current={part === current ? 'step' : undefined}
                    sx={{
                        flex: '1 1 0',
                        minHeight: 44,
                        minWidth: 0,
                        justifyContent: 'flex-start',
                        borderTop: 3,
                        borderColor: part === current ? 'primary.main' : 'divider',
                        color: part === current ? 'text.primary' : 'text.secondary',
                        fontWeight: part === current ? 600 : 400,
                        fontSize: '0.95rem'
                    }}
                >
                    {getName(part)}
                </ButtonBase>
            ))}
        </Stack>
    );
};

export default Progress;
