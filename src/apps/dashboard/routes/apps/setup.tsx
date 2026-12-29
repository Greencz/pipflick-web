import ArrowBack from '@mui/icons-material/ArrowBack';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import React, { useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { saveSetupStep, useConnectedApps } from 'apps/dashboard/features/connectedApps/api';
import Progress from 'apps/dashboard/features/connectedApps/Progress';
import ConnectStep from 'apps/dashboard/features/connectedApps/steps/ConnectStep';
import FolderStep from 'apps/dashboard/features/connectedApps/steps/FolderStep';
import LanguageStep from 'apps/dashboard/features/connectedApps/steps/LanguageStep';
import ProofStep from 'apps/dashboard/features/connectedApps/steps/ProofStep';
import QualityStep from 'apps/dashboard/features/connectedApps/steps/QualityStep';
import ResultStep from 'apps/dashboard/features/connectedApps/steps/ResultStep';
import StartStep from 'apps/dashboard/features/connectedApps/steps/StartStep';
import type { SetupStep } from 'apps/dashboard/features/connectedApps/types';
import { getNeighbour, getPossibleStep, getStepApp } from 'apps/dashboard/features/connectedApps/utils';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

/** Connects Radarr, Sonarr and Bazarr with one thing on each screen. It can be left and goes on where it was. */
export const Component = () => {
    const { api } = useApi();
    const navigate = useNavigate();
    const [ params ] = useSearchParams();
    const { data: apps, isPending } = useConnectedApps();
    const step = apps && getPossibleStep(params.get('step') ?? apps.SetupStep, apps);
    const savedStep = apps?.SetupStep;

    const remember = useCallback((next: SetupStep | 'Done') => {
        // Only a convenience, so nobody has to hear about it when it does not work
        if (api) saveSetupStep(api, next).catch((err: unknown) => console.warn('[ConnectedApps] could not remember the screen', err));
    }, [ api ]);

    // Who only looks something up afterwards has not begun again
    useEffect(() => {
        if (step && step !== 'Start' && savedStep !== 'Done' && savedStep !== step) remember(step);
    }, [ remember, savedStep, step ]);

    const go = useCallback((by: 1 | -1) => {
        if (!apps || !step) return;
        const next = getNeighbour(step, apps, by);
        if (next) navigate(`/dashboard/apps/setup?step=${next}`);
    }, [ apps, navigate, step ]);
    const onNext = useCallback(() => go(1), [ go ]);
    const onBack = useCallback(() => go(-1), [ go ]);
    const onDone = useCallback(() => {
        remember('Done');
        navigate('/dashboard/apps');
    }, [ navigate, remember ]);

    const app = step && getStepApp(step);
    return (
        <Page id='connectedAppsSetupPage' title={globalize.translate('ConnectedAppsTitle')} className='mainAnimatedPage type-interior' shouldAutoFocus={false}>
            <Box className='content-primary' sx={{ maxWidth: '44em' }}>
                {isPending && <Loading />}
                {!isPending && !apps && <Alert severity='error'>{globalize.translate('ConnectedAppsLoadError')}</Alert>}
                {apps && step && (
                    <>
                        <Progress step={step} apps={apps} />
                        {step === 'Start' && <StartStep apps={apps} onNext={onNext} />}
                        {app && step === app && <ConnectStep key={step} kind={app} apps={apps} onNext={onNext} />}
                        {app && step === `${app}Folder` && <FolderStep key={step} kind={app} apps={apps} onNext={onNext} />}
                        {step === 'Quality' && <QualityStep apps={apps} onNext={onNext} />}
                        {step === 'BazarrLanguage' && <LanguageStep apps={apps} onNext={onNext} />}
                        {step === 'Result' && <ResultStep apps={apps} onNext={onNext} onDone={onDone} />}
                        {step === 'Proof' && <ProofStep apps={apps} onNext={onNext} onDone={onDone} />}
                        {step !== 'Start' && <Button variant='text' color='inherit' startIcon={<ArrowBack />} onClick={onBack} sx={{ minHeight: 44, mt: 3, ml: -1 }}>{globalize.translate('ButtonBack')}</Button>}
                    </>
                )}
            </Box>
        </Page>
    );
};

Component.displayName = 'ConnectedAppsSetupPage';
