import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { type AppState, askPhone } from './phone';

interface UpdateNowProps {
    state: AppState
    onStarted: () => unknown
    /** Another button, next to the one that updates. */
    children?: ReactNode
}

/** A newer version of the app, and the button that installs it. */
const UpdateNow: FC<UpdateNowProps> = ({ state: { update, step, percent }, onStarted, children }) => {
    const [ problem, setProblem ] = useState<'PhoneUpdateFailed' | 'PhoneUpdateNotAllowed'>();
    const onUpdate = useCallback(() => {
        setProblem(undefined);
        askPhone('appUpdate').then(({ isAllowed }) => {
            if (!isAllowed) setProblem('PhoneUpdateNotAllowed');
            onStarted();
        }).catch((err: unknown) => {
            console.warn('[Phone] the update did not start', err);
            setProblem('PhoneUpdateFailed');
        });
    }, [ onStarted ]);

    const isBusy = step === 'loading' || step === 'installing';
    const shown = problem ?? (step === 'failed' ? 'PhoneUpdateFailed' : undefined);
    let label = 'PhoneUpdateGet';
    if (isBusy) label = step === 'loading' ? 'PhoneUpdateLoading' : 'PhoneUpdateInstalling';
    return (
        <Paper elevation={4} sx={{ p: 2, borderRadius: 3, pointerEvents: 'auto' }}>
            <Typography sx={{ fontWeight: 700 }}>{globalize.translate('PhoneUpdate', update?.version ?? '')}</Typography>
            {update?.news && <Typography sx={{ mt: 0.5, color: 'text.secondary', whiteSpace: 'pre-line' }}>{update.news}</Typography>}
            {shown && <Alert severity={shown === 'PhoneUpdateFailed' ? 'error' : 'info'} sx={{ mt: 1.5 }}>{globalize.translate(shown)}</Alert>}
            {isBusy && <Typography variant='body2' sx={{ mt: 1.5, color: 'text.secondary' }}>{globalize.translate('PhoneAppGoogle')}</Typography>}
            <Button variant='contained' onClick={onUpdate} disabled={isBusy} sx={{ mt: 1.5, mr: 1, minHeight: 48 }}>{globalize.translate(label, percent)}</Button>
            {children}
        </Paper>
    );
};

export default UpdateNow;
