import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { useRequestSettings } from 'apps/modern/features/requests/api';
import { formatSpace } from 'apps/modern/features/requests/utils';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { saveApp, useAppHealth } from '../api';
import { StateNote } from '../Notes';
import type { AppCheck, AppKind } from '../types';
import { getProblemText, pickChoices } from '../utils';

import StepTitle from './StepTitle';
import type { StepProps } from './types';

interface Choice {
    Id: number
    Name: string
    Help?: string
}

const getLanguageName = (code: string) => {
    try {
        return new Intl.DisplayNames([ globalize.getCurrentLocale() ?? 'en' ], { type: 'language' }).of(code) ?? code;
    } catch {
        return code;
    }
};

const getChoices = (kind: AppKind, check?: AppCheck): Choice[] => {
    if (kind !== 'Bazarr') return check?.QualityProfiles ?? [];
    return check?.LanguageProfiles?.map(({ Id, Name, Languages }) => ({ Id, Name, Help: Languages.map(getLanguageName).join(', ') })) ?? [];
};

/** How much room there is, and that some of it always stays free. */
const Room: FC<{ kind: 'Radarr' | 'Sonarr' }> = ({ kind }) => {
    const { data: settings } = useRequestSettings(true);
    if (!settings) return null;
    const disk = settings.Disks.find(i => i.App === kind);
    return (
        <Alert severity={disk?.IsNearlyFull ? 'warning' : 'info'}>
            {typeof disk?.FreeBytes === 'number' && `${globalize.translate('ConnectedAppsRoom', formatSpace(disk.FreeBytes))} `}
            {globalize.translate(settings.KeepFreeGigabytes > 0 ? 'ConnectedAppsRoomKept' : 'ConnectedAppsRoomNotKept', settings.KeepFreeGigabytes)}
            {' '}
            <Link to='/requests' style={{ color: 'inherit' }}>{globalize.translate('ConnectedAppsRoomChange')}</Link>
        </Alert>
    );
};

/** Which quality new films or series get, or the languages of subtitles. One is chosen already. */
const ChoiceStep: FC<StepProps & { kind: AppKind }> = ({ apps, kind, onNext }) => {
    const { api } = useApi();
    const { data: health, isPending, isFetching, isError, refetch } = useAppHealth(kind);
    const [ picked, setPicked ] = useState<number>();
    const [ isSaving, setIsSaving ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    const isBazarr = kind === 'Bazarr';
    const app = apps[kind];
    const check = health?.Check;
    const choices = getChoices(kind, check);
    const defaults = check && pickChoices(app, check, globalize.getCurrentLocale() ?? 'en');
    const saved = isBazarr ? app.LanguageProfileId : app.QualityProfileId;
    const chosen = picked ?? (isBazarr ? defaults?.LanguageProfileId : defaults?.QualityProfileId);

    const onPick = useCallback((e: ChangeEvent<HTMLInputElement>) => setPicked(Number(e.target.value)), []);
    const onCheck = useCallback(() => {
        void refetch();
    }, [ refetch ]);
    const onSave = useCallback(() => {
        if (!api || chosen === undefined || chosen === saved) {
            onNext();
            return;
        }
        setIsSaving(true);
        setHasFailed(false);
        saveApp(api, kind, isBazarr ? { LanguageProfileId: chosen } : { QualityProfileId: chosen }).then(onNext).catch((err: unknown) => {
            console.error('[ConnectedApps] could not save the choice', err);
            setHasFailed(true);
        }).finally(() => setIsSaving(false));
    }, [ api, chosen, isBazarr, kind, onNext, saved ]);

    const title = isBazarr ? 'ConnectedAppsLanguageTitle' : `ConnectedApps${kind}QualityTitle`;
    const isMissing = check?.State === 'Connected' && !choices.length;
    return (
        <Stack spacing={3}>
            <StepTitle title={globalize.translate(title)} text={globalize.translate(isBazarr ? 'ConnectedAppsLanguageText' : 'ConnectedAppsQualityText', kind)} />
            {isPending && <Skeleton variant='rounded' height={200} aria-label={globalize.translate('ConnectedAppsLooking')} />}
            {(isError || hasFailed) && <Alert severity='error'>{globalize.translate('ConnectedAppsFailed')}</Alert>}
            {check && check.State !== 'Connected' && <StateNote kind={kind} check={check} />}
            {isMissing && <Alert severity='warning'>{getProblemText(kind, isBazarr ? 'NoLanguages' : 'NoQuality')}</Alert>}
            {choices.length > 0 && (
                <RadioGroup value={chosen ?? ''} onChange={onPick} aria-label={globalize.translate(title)}>
                    {choices.map(({ Id, Name, Help }) => (
                        <FormControlLabel
                            key={Id}
                            value={Id}
                            control={<Radio />}
                            label={<>{Name}{Help && <Typography component='span' variant='body2' sx={{ display: 'block', color: 'text.secondary' }}>{Help}</Typography>}</>}
                            sx={{ minHeight: 48, mr: 0 }}
                        />
                    ))}
                </RadioGroup>
            )}
            {kind !== 'Bazarr' && <Room kind={kind} />}
            <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
                <Button onClick={onSave} disabled={isPending || isSaving} sx={{ minHeight: 48 }}>{globalize.translate(isMissing ? 'ConnectedAppsAnyway' : 'Next')}</Button>
                {(isMissing || isError || (check && check.State !== 'Connected')) && <Button variant='outlined' color='inherit' disabled={isFetching} onClick={onCheck} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsCheck')}</Button>}
            </Stack>
        </Stack>
    );
};

export default ChoiceStep;
