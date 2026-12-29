import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import React, { type FC } from 'react';
import { Link } from 'react-router-dom';

import globalize from 'lib/globalize';

import { APP_KINDS, type SetupStep } from './types';
import { getStepApp } from './utils';

/** Where one is in the setup. Each part can be opened directly. */
const Progress: FC<{ step: SetupStep }> = ({ step }) => {
    const current = getStepApp(step) ?? (step === 'Start' ? undefined : 'Result');
    return (
        <Stack component='nav' direction='row' spacing={1} aria-label={globalize.translate('ConnectedAppsParts')} sx={{ mt: 2, mb: 3 }}>
            {([ ...APP_KINDS, 'Result' ] as const).map(part => (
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
                    {part === 'Result' ? globalize.translate('ConnectedAppsPartResult') : part}
                </ButtonBase>
            ))}
        </Stack>
    );
};

export default Progress;
