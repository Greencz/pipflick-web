import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import type { AppCheck, AppKind, AppProblem } from './types';
import { getProblemText, getStateText } from './utils';

interface StateNoteProps {
    kind: AppKind
    check: AppCheck
    /** Tries the address that would work. */
    onUse?: (url: string) => void
}

/** Why an app does not answer the way it should, and what to do about it. */
export const StateNote: FC<StateNoteProps> = ({ kind, check, onUse }) => {
    const { BetterUrl, State, Version } = check;
    const onClick = useCallback(() => {
        if (BetterUrl) onUse?.(BetterUrl);
    }, [ BetterUrl, onUse ]);
    return (
        <Alert severity='warning'>
            {getStateText(kind, check)}
            {State === 'TooOld' && Version && ` ${globalize.translate('ConnectedAppsFoundVersion', Version)}`}
            {State === 'NoHttps' && BetterUrl && onUse && (
                <Button color='inherit' variant='outlined' onClick={onClick} sx={{ display: 'block', minHeight: 44, mt: 1.5, textTransform: 'none', overflowWrap: 'anywhere' }}>
                    {globalize.translate('ConnectedAppsUseAddress', BetterUrl)}
                </Button>
            )}
        </Alert>
    );
};

/** What still has to be done in an app that answers. */
export const ProblemNotes: FC<{ kind: AppKind, problems: AppProblem[] }> = ({ kind, problems }) => {
    if (!problems.length) return null;
    return (
        <Alert severity='warning'>
            <Typography sx={{ fontWeight: 600 }}>{globalize.translate('ConnectedAppsNotFinished', kind)}</Typography>
            <Stack component='ul' spacing={1} sx={{ m: 0, mt: 1, pl: 2.5 }}>
                {problems.map(problem => <li key={problem}>{getProblemText(kind, problem)}</li>)}
            </Stack>
        </Alert>
    );
};
