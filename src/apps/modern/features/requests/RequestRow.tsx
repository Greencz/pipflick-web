import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Api } from '@jellyfin/sdk/lib/api';
import React, { type FC, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { approveRequest, askFor, hideRequest, removeRequest, retryRequest, stopRequest } from './api';
import { openAskDialog } from './askStore';
import MediaPoster from './MediaPoster';
import Progress from './Progress';
import StopDialog, { type StopAnswer } from './StopDialog';
import type { MediaRequest } from './types';
import { canRetry, getErrorText, getProgressText, getSeasonsText, getSizeText } from './utils';

interface RequestRowProps {
    /** The same thing, asked for by one or more people. */
    group: MediaRequest[]
    onError: (text?: string) => void
}

const RequestRow: FC<RequestRowProps> = ({ group, onError }) => {
    const { api, user } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);
    const [ isStopping, setIsStopping ] = useState(false);

    const isAdministrator = !!user?.Policy?.IsAdministrator;
    const mine = group.find(i => i.UserId === user?.Id);
    const request = mine ?? group[0];
    const others = group.filter(i => i !== mine);
    const isWaiting = request.State === 'Waiting';
    const isLive = isWaiting || request.State === 'OnItsWay';
    // Friends see it too, but only those who asked and administrators decide about it
    const canDecide = !!mine || isAdministrator;
    // What only waits for room was already allowed
    const canAnswer = isWaiting && isAdministrator && request.Problem !== 'NoSpace';

    const run = useCallback((action: (api: Api) => Promise<unknown>) => {
        if (!api) return;
        setIsBusy(true);
        onError(undefined);
        action(api).catch((err: unknown) => {
            console.error('[Requests] did not work', err);
            onError(getErrorText(err));
        }).finally(() => setIsBusy(false));
    }, [ api, onError ]);
    const onApprove = useCallback(() => run(async it => {
        if (await approveRequest(it, request.Id) === 'WaitsForSpace') onError(globalize.translate('RequestDiskFull'));
    }), [ onError, request.Id, run ]);
    const onRetry = useCallback(() => run(it => retryRequest(it, request.Id)), [ request.Id, run ]);
    const onMeToo = useCallback(() => run(it => askFor(it, request.Kind, request.ExternalId, { seasons: request.Seasons, wantsNewEpisodes: request.WantsNewEpisodes })), [ request, run ]);
    const onHide = useCallback(() => run(it => hideRequest(it, request.Id, !request.IsHidden)), [ request.Id, request.IsHidden, run ]);
    const onForget = useCallback(() => run(it => Promise.all((mine ? [ mine ] : group).map(i => removeRequest(it, i.Id)))), [ group, mine, run ]);
    const onAskStop = useCallback(() => setIsStopping(true), []);
    const onKeep = useCallback(() => setIsStopping(false), []);
    const onDetails = useCallback(() => openAskDialog(request), [ request ]);
    const onStop = useCallback((answer: StopAnswer) => {
        setIsStopping(false);
        run(it => stopRequest(it, request, answer));
    }, [ request, run ]);

    const details = [
        request.Year,
        getSeasonsText(request),
        request.IsHidden && globalize.translate('RequestIsHidden'),
        others.length > 0 && globalize.translate(mine ? 'RequestAlsoBy' : 'RequestBy', others.map(i => i.UserName).join(', '))
    ].filter(Boolean).join(', ');
    const isPartlyHere = request.Kind === 'Series' && request.State === 'OnItsWay' && !!request.EpisodesHere && !!request.EpisodesWanted;
    const isDownloading = request.State === 'OnItsWay' && request.Step === 'Downloading' && typeof request.Progress === 'number';
    // Its file is not whole yet
    const isComingIn = request.State === 'OnItsWay' && request.Step === 'Importing' && !isPartlyHere;
    const isStuck = isLive && request.Problem !== 'None';
    let color = 'text.secondary';
    if (isStuck) color = 'warning.light';
    else if (request.State === 'Arrived') color = 'success.light';

    return (
        <Stack component='li' direction='row' spacing={2} sx={{ py: 1.5 }}>
            <div className='poster' style={{ width: '4.5em', flexShrink: 0 }}><MediaPoster title={request.Title} url={request.PosterUrl} /></div>
            <Stack sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'center' }}>
                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{request.Title}</Typography>
                <Typography variant='body2' sx={{ color: 'text.secondary' }}>{details}</Typography>
                {!canAnswer && <Typography variant='body2' className='request-state' sx={{ color }}>{[ getProgressText(request), isDownloading && !isStuck && getSizeText(request) ].filter(Boolean).join(' · ')}</Typography>}
                {isStuck && request.ProblemDetail && <Typography variant='body2' sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{request.ProblemDetail}</Typography>}
                {request.State === 'Declined' && request.DeclineReason && <Typography variant='body2' sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{request.DeclineReason}</Typography>}
                {isPartlyHere && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('RequestEpisodesHere', request.EpisodesHere, request.EpisodesWanted)}</Typography>}
                {isDownloading && <div style={{ marginTop: 8, maxWidth: '20em' }}><Progress value={request.Progress ?? 0} title={request.Title} /></div>}
                <Stack direction='row' sx={{ mt: 1, gap: 1, flexWrap: 'wrap' }}>
                    {canAnswer && <Button variant='contained' disabled={isBusy} onClick={onApprove} sx={{ minHeight: 44 }}>{globalize.translate('RequestApprove')}</Button>}
                    {request.ItemId && !isComingIn && <Button variant='contained' component={Link} to={`/details?id=${request.ItemId}`} sx={{ minHeight: 44 }}>{globalize.translate('RequestOpen')}</Button>}
                    {isLive && !canAnswer && <Button variant='outlined' color='inherit' onClick={onDetails} aria-label={`${globalize.translate('RequestDetails')}: ${request.Title}`} sx={{ minHeight: 44 }}>{globalize.translate('RequestDetails')}</Button>}
                    {!mine && isLive && !canAnswer && <Button variant='outlined' color='inherit' disabled={isBusy} onClick={onMeToo} sx={{ minHeight: 44 }}>{globalize.translate('RequestMeToo')}</Button>}
                    {isAdministrator && request.Problem === 'NotInLibrary' && <Button variant='contained' component={Link} to={`/dashboard/apps/setup?step=${request.Kind === 'Movie' ? 'Radarr' : 'Sonarr'}Folder`} sx={{ minHeight: 44 }}>{globalize.translate('RequestCheckFolders')}</Button>}
                    {canDecide && canRetry(request) && <Button variant='outlined' color='inherit' disabled={isBusy} onClick={onRetry} sx={{ minHeight: 44 }}>{globalize.translate('RequestRetry')}</Button>}
                    {canDecide && isLive && (
                        <Button variant='text' color='inherit' disabled={isBusy} onClick={onAskStop} sx={{ minHeight: 44 }}>
                            {globalize.translate(canAnswer && !mine ? 'RequestDecline' : 'RequestCancel')}
                        </Button>
                    )}
                    {mine && isLive && <Button variant='text' color='inherit' disabled={isBusy} onClick={onHide} sx={{ minHeight: 44 }}>{globalize.translate(request.IsHidden ? 'RequestShow' : 'RequestHide')}</Button>}
                    {canDecide && !isLive && <Button variant='text' color='inherit' disabled={isBusy} onClick={onForget} sx={{ minHeight: 44 }}>{globalize.translate('RequestForget')}</Button>}
                </Stack>
            </Stack>
            {isStopping && <StopDialog request={request} isMine={!!mine} canStopForAll={isAdministrator && others.length > 0} onKeep={onKeep} onStop={onStop} />}
        </Stack>
    );
};

export default RequestRow;
