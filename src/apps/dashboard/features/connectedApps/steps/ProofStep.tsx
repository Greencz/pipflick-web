import CheckCircle from '@mui/icons-material/CheckCircle';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDebounceValue } from 'usehooks-ts';

import { useMediaSearch, useRequests } from 'apps/modern/features/requests/api';
import AskDialog from 'apps/modern/features/requests/AskDialog';
import MediaPoster from 'apps/modern/features/requests/MediaPoster';
import RequestRow from 'apps/modern/features/requests/RequestRow';
import type { FoundMedia, MediaRequest } from 'apps/modern/features/requests/types';
import { getFoundText } from 'apps/modern/features/requests/utils';
import { useApi } from 'hooks/useApi';

import globalize from 'lib/globalize';

import { useAppHealth } from '../api';
import type { AppHealth, AppKind, SetupStep } from '../types';
import { canGetSomething, getProblemText, getStateText, hasNoLibrary, isAppSet } from '../utils';

import StepTitle from './StepTitle';
import type { StepProps } from './types';

const FEW = 8;

/** How many of the four stations a title has passed. */
const getPassed = ({ State, Step }: MediaRequest) => {
    if (State === 'Arrived') return 4;
    if (Step === 'Importing') return 2;
    return State === 'OnItsWay' ? 1 : 0;
};

const Journey: FC<{ request: MediaRequest }> = ({ request }) => {
    const passed = getPassed(request);
    const app = request.Kind === 'Movie' ? 'Radarr' : 'Sonarr';
    const isStuck = request.Problem !== 'None';
    return (
        <Stack component='ol' spacing={1.25} sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {[ 1, 2, 3, 4 ].map(station => {
                const isDone = station <= passed;
                const isNow = station === passed + 1 && !isStuck;
                return (
                    <Stack component='li' key={station} direction='row' spacing={1.5} aria-current={isNow ? 'step' : undefined} sx={{ alignItems: 'center', color: isDone || isNow ? 'text.primary' : 'text.secondary' }}>
                        {isDone && <CheckCircle sx={{ color: 'success.light' }} />}
                        {isNow && <CircularProgress size={24} aria-hidden />}
                        {!isDone && !isNow && <RadioButtonUnchecked />}
                        <span>{globalize.translate(`ConnectedAppsStation${station}`, app)}</span>
                    </Stack>
                );
            })}
        </Stack>
    );
};

const canArrive = (health?: AppHealth) => canGetSomething(health) && !hasNoLibrary(health);

const getStepPath = (step: SetupStep) => `/dashboard/apps/setup?step=${step}`;

/** Why one of them cannot get anything yet. */
const Obstacles: FC<{ kind: AppKind, health?: AppHealth }> = ({ kind, health }) => {
    if (!health || canArrive(health)) return null;
    if (canGetSomething(health)) {
        const what = globalize.translate(kind === 'Radarr' ? 'Movies' : 'Shows');
        return <Alert severity='info'>{globalize.translate('ConnectedAppsProofNoLibrary', what)}</Alert>;
    }
    const { State, FoundApp, Problems } = health.Check;
    return (
        <Alert severity='warning'>
            <Typography sx={{ fontWeight: 600 }}>{globalize.translate('ConnectedAppsCannotProve', kind)}</Typography>
            {State !== 'Connected' && getStateText(kind, { State, FoundApp })}
            {State === 'Connected' && Problems.map(i => <Typography key={i} variant='inherit' sx={{ mt: 0.5 }}>{getProblemText(kind, i)}</Typography>)}
        </Alert>
    );
};

const Result: FC<{ media: FoundMedia, onPick: (media: FoundMedia) => void }> = ({ media, onPick }) => {
    const onClick = useCallback(() => onPick(media), [ media, onPick ]);
    return (
        <Stack component='li' direction='row' spacing={2} sx={{ alignItems: 'center', py: 1 }}>
            <div className='poster' style={{ width: '3.5em', flexShrink: 0 }}><MediaPoster title={media.Title} url={media.PosterUrl} /></div>
            <div style={{ flexGrow: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{media.Title}</Typography>
                <Typography variant='body2' sx={{ color: 'text.secondary' }}>
                    {[ media.Year, globalize.translate(media.Kind === 'Movie' ? 'RequestFilm' : 'RequestSeries'), getFoundText(media) ].filter(Boolean).join(', ')}
                </Typography>
            </div>
            <Button variant='outlined' color='inherit' onClick={onClick} aria-label={`${globalize.translate('ConnectedAppsPick')}: ${media.Title}`} sx={{ minHeight: 44, flexShrink: 0 }}>{globalize.translate('ConnectedAppsPick')}</Button>
        </Stack>
    );
};

interface ProofStepProps extends StepProps {
    onDone: () => void
}

/** Gets one title of the administrator's choice and follows it into the library. Nothing starts without a press. */
const ProofStep: FC<ProofStepProps> = ({ apps, onDone }) => {
    const { user } = useApi();
    const [ params, setParams ] = useSearchParams();
    const { data: radarr, isLoading: isRadarrLoading } = useAppHealth('Radarr', isAppSet(apps.Radarr));
    const { data: sonarr, isLoading: isSonarrLoading } = useAppHealth('Sonarr', isAppSet(apps.Sonarr));
    const { data: requests } = useRequests(true);
    const [ typed, setTyped ] = useState('');
    const [ picked, setPicked ] = useState<FoundMedia>();
    const [ error, setError ] = useState<string>();
    const [ term ] = useDebounceValue(typed.trim(), 500);
    const canSearch = canArrive(radarr) || canArrive(sonarr);
    const { data: found, isLoading: isSearching, isError } = useMediaSearch(canSearch ? term : '');

    const onType = useCallback((e: ChangeEvent<HTMLInputElement>) => setTyped(e.target.value), []);
    const setTitle = useCallback((title?: string) => {
        setParams(old => {
            const next = new URLSearchParams(old);
            if (title) next.set('title', title);
            else next.delete('title');
            return next;
        }, { replace: true });
    }, [ setParams ]);
    const onPick = useCallback((media: FoundMedia) => {
        setPicked(media);
        // In the address, so that it is still followed after the page was loaded again
        setTitle(`${media.Kind}.${media.ExternalId}`);
    }, [ setTitle ]);
    const onClose = useCallback(() => setPicked(undefined), []);
    const onAnother = useCallback(() => {
        setTitle();
        setTyped('');
    }, [ setTitle ]);

    const title = params.get('title');
    const followed = requests?.Items.find(i => i.UserId === user?.Id && `${i.Kind}.${i.ExternalId}` === title && i.State !== 'Declined');
    const app = followed?.Kind === 'Series' ? 'Sonarr' : 'Radarr';
    const items = found?.Items.filter(i => canArrive(i.Kind === 'Movie' ? radarr : sonarr)).slice(0, FEW) ?? [];
    const isLoading = isRadarrLoading || isSonarrLoading;
    return (
        <Stack spacing={3}>
            <StepTitle title={globalize.translate('ConnectedAppsProofTitle')} text={globalize.translate('ConnectedAppsProofText')} />
            {isLoading && <Typography role='status'>{globalize.translate('ConnectedAppsLookingAll')}</Typography>}
            {!followed && <Obstacles kind='Radarr' health={radarr} />}
            {!followed && <Obstacles kind='Sonarr' health={sonarr} />}
            {followed && !picked && (
                <Stack spacing={2.5}>
                    <Journey request={followed} />
                    {followed.State === 'Arrived' && <Alert severity='success'>{globalize.translate('ConnectedAppsProven')}</Alert>}
                    {error && <Alert severity='error'>{error}</Alert>}
                    <ul style={{ margin: 0, padding: 0 }}><RequestRow group={[ followed ]} onError={setError} /></ul>
                    {followed.Problem === 'NothingFound' && (
                        <Alert severity='info'>
                            <Typography>{globalize.translate('ConnectedAppsProofQuality', app)}</Typography>
                            <Button component={Link} to={getStepPath(`${app}Quality`)} color='inherit' variant='outlined' sx={{ mt: 1.5, minHeight: 44 }}>{globalize.translate('ConnectedAppsProofOtherQuality')}</Button>
                        </Alert>
                    )}
                    {followed.Problem === 'NotInLibrary' && (
                        <Button component={Link} to={getStepPath(`${app}Folder`)} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>{globalize.translate('ConnectedAppsHowToFix')}</Button>
                    )}
                    {followed.State !== 'Arrived' && <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('ConnectedAppsProofLeave')}</Typography>}
                </Stack>
            )}
            {!followed && canSearch && (
                <div>
                    <TextField label={globalize.translate('ConnectedAppsProofSearch')} value={typed} onChange={onType} fullWidth autoComplete='off' type='search' />
                    <div role='status'>
                        {isSearching && <Typography sx={{ mt: 2 }}>{globalize.translate('RequestSearching')}</Typography>}
                        {(isError || found?.IsIncomplete) && <Alert severity='warning' sx={{ mt: 2 }}>{globalize.translate('RequestsIncomplete')}</Alert>}
                        {found && !items.length && !found.IsIncomplete && <Typography sx={{ mt: 2 }}>{globalize.translate('ConnectedAppsProofNothing')}</Typography>}
                    </div>
                    <Stack component='ul' sx={{ m: 0, mt: 1, p: 0, listStyle: 'none' }}>
                        {items.map(media => <Result key={`${media.Kind}${media.ExternalId}`} media={media} onPick={onPick} />)}
                    </Stack>
                </div>
            )}
            <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap' }}>
                <Button variant={followed?.State === 'Arrived' ? 'contained' : 'outlined'} color={followed?.State === 'Arrived' ? 'primary' : 'inherit'} onClick={onDone} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsFinish')}</Button>
                {followed && <Button variant='text' color='inherit' onClick={onAnother} sx={{ minHeight: 48 }}>{globalize.translate('ConnectedAppsProofAnother')}</Button>}
            </Stack>
            {picked && <AskDialog media={picked} onClose={onClose} />}
        </Stack>
    );
};

export default ProofStep;
