import Check from '@mui/icons-material/Check';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Api } from '@jellyfin/sdk/lib/api';
import React, { type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useSubtitleLanguages } from '../subtitles/api';
import { getLanguageName } from '../subtitles/languages';

import { changeQuality, retryRequest, stopRequest } from './api';
import ChangeQuality from './ChangeQuality';
import PlayButton from './PlayButton';
import Progress from './Progress';
import { formatSize, getQualityName } from './quality';
import StopDialog, { type StopAnswer } from './StopDialog';
import type { MediaRequest, QualityOffer } from './types';
import { canRetry, getDownloadDetails, getEpisodesText, getErrorText, getNextTryText, getProblemText, getProgressText, getSeasonsText, isLive, isLookedForAgain } from './utils';

import './requests.scss';

const HIDDEN = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' } as const;
const STEPS = [ 'RequestStepFind', 'RequestStepDownload', 'RequestStepPlace' ];

/** Which of the steps it is at. */
const getStage = ({ Step }: MediaRequest) => {
    if (Step === 'Importing') return 2;
    return Step === 'Downloading' || Step === 'Queued' ? 1 : 0;
};

const Steps: FC<{ stage: number }> = ({ stage }) => (
    <ol className='waitingSteps'>
        {STEPS.map((step, place) => (
            <li key={step} className={place < stage ? 'isDone' : undefined} aria-current={place === stage ? 'step' : undefined}>
                <span className='waitingSteps-mark' aria-hidden>{place < stage && <Check sx={{ fontSize: '1rem' }} />}</span>
                {globalize.translate(step)}
            </li>
        ))}
    </ol>
);

/** The one thing to know first, and what it means, once something is wrong. */
const getTrouble = (request: MediaRequest, percent: string) => {
    const { Problem, Quality } = request;
    if (Problem === 'NothingFound') return { title: globalize.translate('RequestShortNothing'), help: Quality ? globalize.translate('RequestNothingIn', getQualityName(Quality)) : getProblemText(request) };
    return { title: percent || globalize.translate(isLookedForAgain(request) ? 'RequestShortNothing' : 'RequestShortStuck'), help: getProblemText(request) };
};

/** The one thing to know first, and what it means. */
const getHeadline = (request: MediaRequest) => {
    const { State, Step, Problem, Progress: progress, Quality: quality } = request;
    const name = quality ? getQualityName(quality) : '';
    if (State === 'Arrived') return { title: globalize.translate('RequestArrived'), help: request.WantsNewEpisodes ? globalize.translate('RequestNewEpisodesOn') : name };
    if (State !== 'OnItsWay') return { title: getProgressText(request), help: globalize.translate(Problem === 'NoSpace' ? 'RequestWaitsForSpaceHelp' : 'RequestWaitingHelp') };
    const percent = Step === 'Downloading' && typeof progress === 'number' ? globalize.translate('RequestPercent', progress) : '';
    if (Problem !== 'None') return getTrouble(request, percent);
    if (percent) return { title: percent, help: getDownloadDetails(request) };
    return { title: getProgressText(request), help: Step === 'Searching' ? globalize.translate('RequestSearchingHelp') : name };
};

/** What the page reads out. Only when something new happens, not with every percent. */
const getSpoken = (request: MediaRequest) => {
    if (request.State === 'OnItsWay' && request.Step === 'Downloading' && request.Problem === 'None') return globalize.translate('RequestDownloadingStart');
    const { title, help } = getHeadline(request);
    return `${title}. ${help}`;
};

/** How far it is, in words and as a bar. */
const Standing: FC<{ request: MediaRequest }> = ({ request }) => {
    const { State, Step, Problem, Progress: progress, IsReplacement, ProblemDetail } = request;
    const { title, help } = getHeadline(request);
    const isComing = State === 'OnItsWay';
    const isTroubled = isComing && Problem !== 'None';
    return (
        <>
            <Typography role='status' sx={HIDDEN}>{getSpoken(request)}</Typography>
            <Typography sx={{ fontSize: '2.1rem', fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums', color: State === 'Arrived' ? 'success.light' : undefined }}>{title}</Typography>
            {help && <Typography className={isTroubled ? 'isTroubled' : undefined} sx={{ mt: 0.5, color: isTroubled ? undefined : 'text.secondary', '&::first-letter': { textTransform: 'uppercase' } }}>{help}</Typography>}
            {isComing && IsReplacement && <Typography sx={{ mt: 0.5, color: 'text.secondary' }}>{globalize.translate('QualityChangeHere')}</Typography>}
            {isComing && Step === 'Downloading' && typeof progress === 'number' && <Stack sx={{ mt: 1.5 }}><Progress value={progress} title={request.Title} /></Stack>}
            {isTroubled && ProblemDetail && <Typography variant='body2' sx={{ mt: 1, color: 'text.secondary', overflowWrap: 'anywhere' }}>{ProblemDetail}</Typography>}
        </>
    );
};

interface WayOutProps {
    request: MediaRequest
    canDecide: boolean
    isBusy: boolean
    onOther: () => void
}

/** What happens next when it is slow, or what there is instead when nothing was found. */
const WayOut: FC<WayOutProps> = ({ request, canDecide, isBusy, onOther }) => {
    const { State, Problem, DateNextTry, OtherQuality: other, OtherSize: size } = request;
    if (State !== 'OnItsWay' || (Problem !== 'Slow' && !other)) return null;
    const isSlow = Problem === 'Slow' || !other;
    return (
        <Stack sx={{ mt: 2, p: 1.75, border: '1px solid rgba(255, 207, 138, .4)', borderRadius: 3 }}>
            <Typography>{isSlow ? getNextTryText(DateNextTry) : globalize.translate('RequestOtherQuality', getQualityName(other), formatSize(size ?? 0))}</Typography>
            {canDecide && !isSlow && <Button variant='contained' disabled={isBusy} onClick={onOther} sx={{ mt: 1.5, minHeight: 44, alignSelf: 'flex-start' }}>{globalize.translate('RequestGetIn', getQualityName(other))}</Button>}
        </Stack>
    );
};

interface ButtonsProps {
    request: MediaRequest
    offer?: QualityOffer
    canDecide: boolean
    isBusy: boolean
    onRetry: () => void
    onChange: () => void
    onAskStop: () => void
    onClose: () => void
}

const Buttons: FC<ButtonsProps> = ({ request, offer, canDecide, isBusy, onRetry, onChange, onAskStop, onClose }) => {
    const isHere = request.State === 'Arrived';
    const isSlow = request.Problem === 'Slow';
    // Without another copy trying again would only begin anew with the same one
    const mayRetry = canDecide && canRetry(request) && (!isSlow || !!request.DateNextTry);
    const mayChange = offer?.CanChange && offer.Qualities.length > 1 && (request.Kind === 'Movie' || isLive(request));
    return (
        <Stack direction='row' sx={{ mt: 2, gap: 1, flexWrap: 'wrap' }}>
            {(isHere || !!getEpisodesText(request)) && request.ItemId && <PlayButton request={request} onPlay={onClose} />}
            {mayRetry && <Button variant='outlined' color='inherit' disabled={isBusy} onClick={onRetry} sx={{ minHeight: 44 }}>{globalize.translate(isSlow ? 'RequestTryOther' : 'RequestRetry')}</Button>}
            {mayChange && <Button variant='outlined' color='inherit' disabled={isBusy} onClick={onChange} sx={{ minHeight: 44 }}>{globalize.translate(isHere ? 'QualityGetBetter' : 'QualityChange')}</Button>}
            {canDecide && isLive(request) && <Button variant='text' color='inherit' disabled={isBusy} onClick={onAskStop} sx={{ minHeight: 44 }}>{globalize.translate('RequestStop')}</Button>}
        </Stack>
    );
};

/** Which subtitles come with it. */
const Subtitles: FC<{ languages: string[] }> = ({ languages }) => {
    const { state } = useSubtitleLanguages();
    if (state !== 'Done' || !languages.length) return null;
    const names = languages.map(i => getLanguageName(i, globalize.getCurrentLocale() || 'en')).join(', ');
    return <Typography sx={{ mt: 1, color: 'text.secondary' }}>{globalize.translate('RequestSubtitlesComing', names)}</Typography>;
};

interface WaitingPanelProps {
    request: MediaRequest
    others: string[]
    offer?: QualityOffer
    minutes?: number | null
    /** Whoever comes from the page of the film only wants the qualities. */
    isChoosing?: boolean
    onClose: () => void
}

/** How far something is, how long it takes, and what can be done about it. */
const WaitingPanel: FC<WaitingPanelProps> = ({ request, others, offer, minutes, isChoosing = false, onClose }) => {
    const { api, user } = useApi();
    const [ isChanging, setIsChanging ] = useState(isChoosing);
    const [ isStopping, setIsStopping ] = useState(false);
    const [ isBusy, setIsBusy ] = useState(false);
    const [ error, setError ] = useState<string>();

    const isMine = request.UserId === user?.Id;
    const isAdministrator = !!user?.Policy?.IsAdministrator;
    const canDecide = isMine || isAdministrator;
    const { OtherQuality: other } = request;

    const run = useCallback((action: (api: Api) => Promise<unknown>) => {
        if (!api) return;
        setIsBusy(true);
        setError(undefined);
        action(api).catch((err: unknown) => {
            console.error('[WaitingPanel] did not work', err);
            setError(getErrorText(err));
        }).finally(() => setIsBusy(false));
    }, [ api ]);
    const onRetry = useCallback(() => run(it => retryRequest(it, request.Id)), [ request.Id, run ]);
    const onOther = useCallback(() => run(it => changeQuality(it, request.Kind, request.ExternalId, other!)), [ other, request.ExternalId, request.Kind, run ]);
    const onChange = useCallback(() => setIsChanging(true), []);
    const onChanged = useCallback(() => setIsChanging(false), []);
    const onAskStop = useCallback(() => setIsStopping(true), []);
    const onKeep = useCallback(() => setIsStopping(false), []);
    const onStop = useCallback((answer: StopAnswer) => {
        setIsStopping(false);
        run(async it => {
            await stopRequest(it, request, answer);
            onClose();
        });
    }, [ onClose, request, run ]);

    if (isChanging && offer) {
        const isHere = request.Kind === 'Movie' && (request.State === 'Arrived' || !!request.IsReplacement);
        return <ChangeQuality kind={request.Kind} externalId={request.ExternalId} offer={offer} current={isHere ? offer.Current : request.Quality} minutes={minutes} isHere={isHere} others={isLive(request) ? others : []} onClose={onChanged} />;
    }

    const isComing = request.State === 'OnItsWay';
    const episodes = getEpisodesText(request);
    return (
        <>
            {request.Kind === 'Series' && <Typography sx={{ mb: 0.5, fontWeight: 600 }}>{getSeasonsText(request)}</Typography>}
            {episodes && <Typography sx={{ mb: 1, color: 'success.light' }}>{episodes}</Typography>}
            <Standing request={request} />
            <WayOut request={request} canDecide={canDecide} isBusy={isBusy} onOther={onOther} />
            {error && <Alert severity='error' sx={{ mt: 2 }}>{error}</Alert>}
            {isComing && request.Step !== 'NotOutYet' && <Steps stage={getStage(request)} />}
            {others.length > 0 && <Typography sx={{ mt: 1, color: 'text.secondary' }}>{globalize.translate(isMine ? 'RequestAlsoBy' : 'RequestComingFor', others.join(', '))}</Typography>}
            {isComing && !request.IsReplacement && <Subtitles languages={request.SubtitleLanguages ?? []} />}
            {isMine && isComing && request.Problem === 'None' && <Typography sx={{ mt: 1, color: 'text.secondary' }}>{globalize.translate('RequestYouWillBeTold')}</Typography>}
            <Buttons request={request} offer={offer} canDecide={canDecide} isBusy={isBusy} onRetry={onRetry} onChange={onChange} onAskStop={onAskStop} onClose={onClose} />
            {isStopping && <StopDialog request={request} isMine={isMine} others={others} canStopForAll={isAdministrator && others.length > 0} onKeep={onKeep} onStop={onStop} />}
        </>
    );
};

export default WaitingPanel;
