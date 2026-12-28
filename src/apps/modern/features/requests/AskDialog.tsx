import BookmarkAdd from '@mui/icons-material/BookmarkAdd';
import Close from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import { openSaveDialog } from '../social/saveStore';

import { askFor, useFilm, useRequests, useSeasons } from './api';
import MediaPoster from './MediaPoster';
import SeasonPicker from './SeasonPicker';
import type { AskOutcome, FoundMedia, MediaTitle, SeriesSeasons } from './types';
import { getErrorText, getFoundText, getOutcomeText } from './utils';

interface AskDialogProps {
    media: MediaTitle & Partial<FoundMedia>
    onClose: () => void
}

type Media = AskDialogProps['media'];

const canAskForFilm = ({ State }: Media) => !State || State === 'None' || State === 'Declined';

const canAskForMore = ({ Seasons, IsEnded, WantsNewEpisodes }: SeriesSeasons) => (
    Seasons.some(i => i.State === 'None') || (!IsEnded && !WantsNewEpisodes)
);

const getAskText = ({ Kind, IsComing, AskedBy }: Media, hasToWait: boolean) => {
    if (Kind === 'Movie' && (IsComing || AskedBy?.length)) return globalize.translate('RequestMeToo');
    return globalize.translate(hasToWait ? 'RequestAsk' : 'RequestGet');
};

interface AskButtonsProps {
    canAsk: boolean
    canSave: boolean
    isDone: boolean
    isDisabled: boolean
    text: string
    error?: string
    onAsk: () => void
    onSave: () => void
    onClose: () => void
}

/** Outside of what scrolls, so that they are in sight below many seasons too. */
const AskButtons: FC<AskButtonsProps> = ({ canAsk, canSave, isDone, isDisabled, text, error, onAsk, onSave, onClose }) => {
    if (!canAsk && !canSave && !isDone) return null;
    return (
        <Stack spacing={1.5} sx={{ px: 3, pt: 1.5, pb: 2.5 }}>
            {error && <Alert severity='error'>{error}</Alert>}
            {isDone && <Button variant='contained' fullWidth onClick={onClose} sx={{ minHeight: 48 }}>{globalize.translate('ButtonClose')}</Button>}
            {canAsk && <Button variant='contained' fullWidth disabled={isDisabled} onClick={onAsk} sx={{ minHeight: 48 }}>{text}</Button>}
            {canSave && <Button variant='text' color='inherit' fullWidth startIcon={<BookmarkAdd />} onClick={onSave} sx={{ minHeight: 44 }}>{globalize.translate('RequestSave')}</Button>}
        </Stack>
    );
};

const AskedBy: FC<{ media: Media }> = ({ media }) => {
    if (!media.AskedBy?.length) return null;
    return <Typography sx={{ mb: 1, color: 'primary.light' }}>{globalize.translate(media.IsComing ? 'RequestComingFor' : 'RequestAskedBy', media.AskedBy.join(', '))}</Typography>;
};

/** What became of a film so far, and when it comes out. */
const FilmStanding: FC<{ media: Media, canAsk: boolean }> = ({ media, canAsk }) => {
    const text = getFoundText({ State: 'None', IsComing: false, AskedBy: [], SeasonCount: 0, SeasonsHere: 0, ...media });
    if (!text) return null;
    return canAsk ? <Typography sx={{ mb: 1, color: 'primary.light' }}>{text}</Typography> : <Alert severity='info'>{text}</Alert>;
};

const Overview: FC<{ text?: string | null, isLoading: boolean, isError: boolean, isShort: boolean }> = ({ text, isLoading, isError, isShort }) => {
    if (isLoading) return <Skeleton variant='rounded' height={120} sx={{ flexGrow: 1 }} aria-label={globalize.translate('RequestOverviewLoading')} />;
    return (
        <Typography sx={{ maxHeight: isShort ? '7.5em' : '14em', overflowY: 'auto' }}>
            {text || globalize.translate(isError ? 'RequestOverviewFailed' : 'RequestNoOverview')}
        </Typography>
    );
};

/** What a film or series is about, and the button to ask for it. */
const AskDialog: FC<AskDialogProps> = ({ media, onClose }) => {
    useBackToClose(true, onClose);
    const { api, user } = useApi();
    const { data: requests } = useRequests();
    const isSeries = media.Kind === 'Series';
    const { data: series, isError } = useSeasons(isSeries ? media.ExternalId : undefined);
    const { data: film, isLoading: isFilmLoading, isError: isFilmError } = useFilm(isSeries || media.Overview ? undefined : media.ExternalId);
    const [ picked, setPicked ] = useState<number[]>();
    const [ wantsNew, setWantsNew ] = useState(false);
    const [ isHidden, setIsHidden ] = useState(false);
    const [ isBusy, setIsBusy ] = useState(false);
    const [ outcome, setOutcome ] = useState<AskOutcome>();
    const [ error, setError ] = useState<string>();

    // Most people start with the first season they don't have
    const open = series?.Seasons.filter(i => i.State === 'None').map(i => i.Number) ?? [];
    const chosen = picked ?? open.slice(0, 1);

    const onAsk = useCallback(() => {
        if (!api) return;
        setIsBusy(true);
        setError(undefined);
        askFor(api, media.Kind, media.ExternalId, chosen, wantsNew, isHidden).then(setOutcome).catch((err: unknown) => {
            console.error('[AskDialog] could not ask', err);
            setError(getErrorText(err));
        }).finally(() => setIsBusy(false));
    }, [ api, chosen, isHidden, media.ExternalId, media.Kind, wantsNew ]);
    const onHide = useCallback((_: ChangeEvent, isOn: boolean) => setIsHidden(isOn), []);
    const onSave = useCallback(() => {
        onClose();
        openSaveDialog({ wish: media, name: media.Title });
    }, [ media, onClose ]);

    const hasToWait = !!requests?.NeedsApproval && !user?.Policy?.IsAdministrator;
    const canAsk = !outcome && (isSeries ? !!series && canAskForMore(series) : canAskForFilm(media));
    const isNothing = isSeries && !chosen.length && !wantsNew;
    // What is in the library is saved from its own page
    const canSave = !outcome && !media.ItemId && (!isSeries || (!!series && !series.ItemId));
    const kind = globalize.translate(isSeries ? 'RequestSeries' : 'RequestFilm');
    const poster = media.PosterUrl ?? series?.PosterUrl;
    const dateOut = media.DateOut ?? film?.DateOut;

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth='sm' aria-labelledby='ask-dialog-title'>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'flex-start', pl: 3, pr: 1, pt: 1.5 }}>
                <Stack sx={{ flexGrow: 1, minWidth: 0, pt: 1 }}>
                    <Typography id='ask-dialog-title' variant='h2' sx={{ fontSize: '1.35rem', fontWeight: 700, overflowWrap: 'anywhere' }}>{media.Title}</Typography>
                    <Typography sx={{ color: 'text.secondary' }}>{[ media.Year, kind ].filter(Boolean).join(', ')}</Typography>
                </Stack>
                <IconButton onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            <DialogContent>
                {!outcome && (
                    <Stack direction='row' spacing={2} sx={{ mb: 2 }}>
                        <div style={{ width: isSeries ? '5em' : '7.5em', flexShrink: 0 }}><MediaPoster key={poster} title={media.Title} url={poster} /></div>
                        <Overview text={media.Overview || series?.Overview || film?.Overview} isLoading={isFilmLoading} isError={isFilmError} isShort={isSeries} />
                    </Stack>
                )}
                {isSeries && !series && !isError && <Skeleton variant='rounded' height={160} sx={{ mb: 2 }} aria-label={globalize.translate('RequestSeasons')} />}
                {isSeries && isError && <Alert severity='warning'>{globalize.translate('RequestSeasonsFailed')}</Alert>}
                {!outcome && series && <SeasonPicker series={series} chosen={chosen} onChoose={setPicked} wantsNew={wantsNew} onWantsNew={setWantsNew} />}
                {!outcome && isSeries && <AskedBy media={media} />}
                {!outcome && !isSeries && <FilmStanding media={{ ...media, DateOut: dateOut }} canAsk={canAsk} />}
                {canAsk && (
                    <>
                        <FormControlLabel control={<Switch checked={isHidden} onChange={onHide} />} label={globalize.translate('RequestHide')} sx={{ minHeight: 48 }} />
                        {isHidden && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate(user?.Policy?.IsAdministrator ? 'RequestHideHelpOwner' : 'RequestHideHelp')}</Typography>}
                    </>
                )}
                {outcome && <Alert severity={outcome === 'WaitsForSpace' ? 'warning' : 'success'}>{getOutcomeText(outcome, isSeries ? null : dateOut)}</Alert>}
                {!outcome && series && !canAsk && <Alert severity='info'>{globalize.translate('RequestNothingMore')}</Alert>}
            </DialogContent>
            <AskButtons canAsk={canAsk} canSave={canSave} isDone={!!outcome} isDisabled={isBusy || isNothing} text={getAskText(media, hasToWait)} error={error} onAsk={onAsk} onSave={onSave} onClose={onClose} />
        </Dialog>
    );
};

export default AskDialog;
