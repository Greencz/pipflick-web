import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import SubtitleChoice, { SubtitleList } from 'apps/modern/features/requests/SubtitleChoice';
import { useSubtitlePicks } from 'apps/modern/features/requests/useSubtitlePicks';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { saveSubtitleSetup, useSubtitleSetup } from '../api';
import type { SubtitleSetup } from '../types';

import StepTitle from './StepTitle';
import type { StepProps } from './types';

const LanguageForm: FC<{ setup: SubtitleSetup, onNext: () => void }> = ({ setup, onNext }) => {
    const { api } = useApi();
    const picks = useSubtitlePicks(setup.Languages);
    const [ isMachine, setIsMachine ] = useState(setup.IsMachineTranslated);
    const [ isSaving, setIsSaving ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);
    const languages = picks?.chosen ?? [];
    const onMachine = useCallback((_: ChangeEvent, isOn: boolean) => setIsMachine(isOn), []);
    const onSave = useCallback(() => {
        if (!api) return;
        setIsSaving(true);
        setHasFailed(false);
        saveSubtitleSetup(api, { Languages: languages, IsMachineTranslated: isMachine }).then(onNext).catch((err: unknown) => {
            console.error('[ConnectedApps] could not save the languages', err);
            setHasFailed(true);
        }).finally(() => setIsSaving(false));
    }, [ api, isMachine, languages, onNext ]);

    if (picks?.isPicking) return <Box sx={{ mx: -2 }}><SubtitleList picks={picks} /></Box>;

    return (
        <>
            {picks && <SubtitleChoice picks={picks} title={globalize.translate('ConnectedAppsLanguageAlways')} help={globalize.translate(languages.length ? 'ConnectedAppsLanguageHelp' : 'ConnectedAppsLanguageNone')} />}
            <div>
                <FormControlLabel control={<Switch checked={isMachine} disabled={isSaving} onChange={onMachine} />} label={globalize.translate('ConnectedAppsMachine')} sx={{ minHeight: 48, mr: 0 }} />
                <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('ConnectedAppsMachineHelp')}</Typography>
            </div>
            {!setup.HasSources && <Alert severity='info'>{globalize.translate('ConnectedAppsSources')}</Alert>}
            {hasFailed && <Alert severity='error'>{globalize.translate('ConnectedAppsFailed')}</Alert>}
            <div role='status'>{isSaving && <Typography>{globalize.translate('ConnectedAppsLanguageSaving')}</Typography>}</div>
            <div><Button onClick={onSave} disabled={isSaving || !languages.length} sx={{ minHeight: 48 }}>{globalize.translate('Next')}</Button></div>
        </>
    );
};

/** The languages of subtitles that come by themselves. Bazarr is set up for them, whatever it knew before. */
const LanguageStep: FC<StepProps> = ({ onNext }) => {
    const { data: setup, isPending, isFetching, isError, refetch } = useSubtitleSetup();
    const onCheck = useCallback(() => {
        void refetch();
    }, [ refetch ]);

    return (
        <Stack spacing={3}>
            <StepTitle title={globalize.translate('ConnectedAppsLanguageTitle')} text={globalize.translate('ConnectedAppsLanguageText')} />
            {isPending && <Skeleton variant='rounded' height={200} aria-label={globalize.translate('ConnectedAppsLooking')} />}
            {setup && <LanguageForm setup={setup} onNext={onNext} />}
            {isError && (
                <>
                    <Alert severity='error'>{globalize.translate('ConnectedAppsStateUnreachable', 'Bazarr', '6767', 'bazarr')}</Alert>
                    <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
                        <Button disabled={isFetching} onClick={onCheck} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsCheck')}</Button>
                        <Button variant='text' color='inherit' onClick={onNext} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsAnyway')}</Button>
                    </Stack>
                </>
            )}
        </Stack>
    );
};

export default LanguageStep;
