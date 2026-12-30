import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import React, { type FC, useCallback } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { describeProblem } from './problems';

interface LanguagesProblemProps {
    state?: string
    refetch: () => Promise<unknown>
}

/** Why there are no languages to get subtitles in. */
const LanguagesProblem: FC<LanguagesProblemProps> = ({ state, refetch }) => {
    const { user } = useApi();
    const { text, canRetry } = describeProblem(state ?? 'Failed', user?.Policy?.IsAdministrator);
    const onRetry = useCallback(() => {
        void refetch();
    }, [ refetch ]);
    return (
        <Alert severity='info' sx={{ m: 1 }}>
            {text}
            {canRetry && <Box><Button variant='text' color='inherit' size='small' onClick={onRetry} sx={{ minHeight: 44 }}>{globalize.translate('SubtitlesTryAgain')}</Button></Box>}
        </Alert>
    );
};

export default LanguagesProblem;
