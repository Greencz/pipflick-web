import Close from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { askFor, useRequests, useSeasons } from './api';
import MediaPoster from './MediaPoster';
import SeasonPicker from './SeasonPicker';
import type { AskOutcome, FoundMedia, MediaTitle } from './types';
import { getErrorText, getOutcomeText, getStateText } from './utils';

interface AskDialogProps {
    media: MediaTitle & Partial<Pick<FoundMedia, 'State' | 'Progress'>>
    onClose: () => void
}

/** What a film or series is about, and the button to ask for it. */
const AskDialog: FC<AskDialogProps> = ({ media, onClose }) => {
    const { api, user } = useApi();
    const { data: requests } = useRequests();
    const isSeries = media.Kind === 'Series';
    const { data: series, isError } = useSeasons(isSeries ? media.ExternalId : undefined);
    const [ picked, setPicked ] = useState<number[]>();
    const [ wantsNew, setWantsNew ] = useState(false);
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
        askFor(api, media.Kind, media.ExternalId, chosen, wantsNew).then(setOutcome).catch((err: unknown) => {
            console.error('[AskDialog] could not ask', err);
            setError(getErrorText(err));
        }).finally(() => setIsBusy(false));
    }, [ api, chosen, media.ExternalId, media.Kind, wantsNew ]);

    const hasToWait = !!requests?.NeedsApproval && !user?.Policy?.IsAdministrator;
    const isOpen = isSeries ? open.length > 0 || (!!series && !series.IsEnded && !series.WantsNewEpisodes) : !media.State || media.State === 'None' || media.State === 'Declined';
    const canAsk = !outcome && isOpen && !(isSeries && isError);
    const isNothing = isSeries && !chosen.length && !wantsNew;
    const kind = globalize.translate(isSeries ? 'RequestSeries' : 'RequestFilm');
    const poster = media.PosterUrl ?? series?.PosterUrl;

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
                        <Typography sx={{ maxHeight: isSeries ? '7.5em' : '14em', overflowY: 'auto' }}>{media.Overview || series?.Overview || globalize.translate('RequestNoOverview')}</Typography>
                    </Stack>
                )}
                {isSeries && !series && !isError && <Skeleton variant='rounded' height={160} sx={{ mb: 2 }} aria-label={globalize.translate('RequestSeasons')} />}
                {isSeries && isError && <Alert severity='warning'>{globalize.translate('RequestSeasonsFailed')}</Alert>}
                {!outcome && series && <SeasonPicker series={series} chosen={chosen} onChoose={setPicked} wantsNew={wantsNew} onWantsNew={setWantsNew} />}
                {outcome && <Alert severity={outcome === 'WaitsForSpace' ? 'warning' : 'success'}>{getOutcomeText(outcome)}</Alert>}
                {!outcome && series && !canAsk && <Alert severity='info'>{globalize.translate('RequestNothingMore')}</Alert>}
                {!outcome && !isSeries && !canAsk && <Alert severity='info'>{getStateText(media.State ?? 'None', media.Progress)}</Alert>}
            </DialogContent>
            {/* Outside of what scrolls, so that it is in sight below many seasons too */}
            {(canAsk || outcome) && (
                <Stack spacing={1.5} sx={{ px: 3, pt: 1.5, pb: 2.5 }}>
                    {error && <Alert severity='error'>{error}</Alert>}
                    {outcome ? (
                        <Button variant='contained' fullWidth onClick={onClose} sx={{ minHeight: 48 }}>{globalize.translate('ButtonClose')}</Button>
                    ) : (
                        <Button variant='contained' fullWidth disabled={isBusy || isNothing} onClick={onAsk} sx={{ minHeight: 48 }}>{globalize.translate(hasToWait ? 'RequestAsk' : 'RequestGet')}</Button>
                    )}
                </Stack>
            )}
        </Dialog>
    );
};

export default AskDialog;
