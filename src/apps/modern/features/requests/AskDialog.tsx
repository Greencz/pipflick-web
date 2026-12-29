import Close from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useState } from 'react';

import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import { formatMinutes } from '../statistics/utils';

import AboutMedia from './AboutMedia';
import { useFilm, useQualities, useRequests, useSeasons } from './api';
import AskForm from './AskForm';
import ChangeQuality from './ChangeQuality';
import MediaPoster from './MediaPoster';
import type { AskOutcome, FoundMedia, MediaTitle } from './types';
import { withRequests } from './utils';
import WaitingPanel from './WaitingPanel';

interface AskDialogProps {
    media: MediaTitle & Partial<FoundMedia> & { isChoosing?: boolean }
    onClose: () => void
}

const Overview: FC<{ text?: string | null, isLoading: boolean, isError: boolean, isShort: boolean }> = ({ text, isLoading, isError, isShort }) => {
    if (isLoading) return <Skeleton variant='rounded' height={120} sx={{ flexGrow: 1 }} aria-label={globalize.translate('RequestOverviewLoading')} />;
    return (
        <Typography sx={{ maxHeight: isShort ? '7.5em' : '14em', overflowY: 'auto' }}>
            {text || globalize.translate(isError ? 'RequestOverviewFailed' : 'RequestNoOverview')}
        </Typography>
    );
};

/** What is known about a title, put together from the lists, the requests and the film database. */
const useMedia = (found: AskDialogProps['media']) => {
    const { user } = useApi();
    const { data: requests } = useRequests(true);
    const media = withRequests({ State: 'None', IsComing: false, AskedBy: [], SeasonCount: 0, SeasonsHere: 0, ...found }, requests?.Items, user?.Id);
    const isSeries = media.Kind === 'Series';
    const series = useSeasons(isSeries ? media.ExternalId : undefined);
    const film = useFilm(isSeries ? undefined : media.ExternalId);
    const more = isSeries ? series.data : film.data;
    return {
        media: {
            ...media,
            PosterUrl: media.PosterUrl ?? more?.PosterUrl,
            Overview: media.Overview || more?.Overview,
            DateOut: media.DateOut ?? film.data?.DateOut,
            Minutes: media.Minutes ?? film.data?.Minutes
        },
        series: series.data,
        areSeasonsMissing: series.isError,
        isLoading: series.isLoading,
        isOverviewLoading: film.isLoading && !media.Overview,
        hasOverviewFailed: film.isError,
        hasToWait: !!requests?.NeedsApproval && !user?.Policy?.IsAdministrator
    };
};

/** What a film or series is about, and the button to ask for it. Once somebody asked, how far it is. */
const AskDialog: FC<AskDialogProps> = ({ media: found, onClose }) => {
    useBackToClose(true, onClose);
    const { media, series, areSeasonsMissing, isLoading, isOverviewLoading, hasOverviewFailed, hasToWait } = useMedia(found);
    const { data: offer } = useQualities(media.Kind, media.ExternalId);
    const [ outcome, setOutcome ] = useState<AskOutcome>();

    const isSeries = media.Kind === 'Series';
    const request = media.Request?.State === 'Declined' ? undefined : media.Request;
    // It is here, and the only thing left to want is a better picture
    const isHere = !isSeries && !!media.ItemId && !request;
    // Nothing more to ask for. Whoever sees a film on its way for a friend can still join
    const isSettled = !isSeries && (isHere || (!!request && media.State !== 'None' && media.State !== 'Declined'));
    const length = !isSeries && media.Minutes ? formatMinutes(media.Minutes) : '';
    const content = (
        <>
            {!request && !outcome && (
                <Stack direction='row' spacing={2} sx={{ mb: 2 }}>
                    <div style={{ width: isSeries ? '5em' : '7.5em', flexShrink: 0 }}><MediaPoster key={media.PosterUrl} title={media.Title} url={media.PosterUrl} /></div>
                    <Overview text={media.Overview} isLoading={isOverviewLoading} isError={hasOverviewFailed} isShort={isSeries} />
                </Stack>
            )}
            {request && <WaitingPanel request={request} others={media.AskedBy} offer={offer} minutes={media.Minutes} isChoosing={found.isChoosing && request.State === 'Arrived'} onClose={onClose} />}
            {isHere && offer && <ChangeQuality kind={media.Kind} externalId={media.ExternalId} offer={offer} current={offer.Current} minutes={media.Minutes} isHere others={[]} onClose={onClose} />}
            {!outcome && <AboutMedia kind={media.Kind} externalId={media.ExternalId} title={media.Title} />}
            {isLoading && <Skeleton variant='rounded' height={160} sx={{ mb: 2 }} aria-label={globalize.translate('RequestSeasons')} />}
            {areSeasonsMissing && <Alert severity='warning'>{globalize.translate('RequestSeasonsFailed')}</Alert>}
        </>
    );

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth='sm' aria-labelledby='ask-dialog-title'>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'flex-start', pl: 3, pr: 1, pt: 1.5 }}>
                <Stack sx={{ flexGrow: 1, minWidth: 0, pt: 1 }}>
                    <Typography id='ask-dialog-title' variant='h2' sx={{ fontSize: '1.35rem', fontWeight: 700, overflowWrap: 'anywhere' }}>{media.Title}</Typography>
                    <Typography sx={{ color: 'text.secondary' }}>{[ media.Year, globalize.translate(isSeries ? 'RequestSeries' : 'RequestFilm'), length ].filter(Boolean).join(' · ')}</Typography>
                </Stack>
                <IconButton onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            {isSettled ? <DialogContent>{content}</DialogContent> : (
                <AskForm media={media} series={series} offer={offer} minutes={media.Minutes} hasToWait={hasToWait} isWaiting={!!request} outcome={outcome} onOutcome={setOutcome} onClose={onClose}>
                    {content}
                </AskForm>
            )}
        </Dialog>
    );
};

export default AskDialog;
