import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Api } from '@jellyfin/sdk/lib/api';
import React, { type FC, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { approveRequest, declineRequest, markRequestsSeen, removeRequest, useRequests } from 'apps/modern/features/requests/api';
import MediaPoster from 'apps/modern/features/requests/MediaPoster';
import type { MediaRequest } from 'apps/modern/features/requests/types';
import { getErrorText, getStateText } from 'apps/modern/features/requests/utils';
import EmptyState from 'components/EmptyState';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

interface RequestRowProps {
    request: MediaRequest
    onError: (text?: string) => void
}

const RequestRow: FC<RequestRowProps> = ({ request, onError }) => {
    const { api, user } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);

    const run = useCallback((action: (api: Api, id: string) => Promise<void>) => {
        if (!api) return;
        setIsBusy(true);
        onError(undefined);
        action(api, request.Id).catch((err: unknown) => {
            console.error('[Requests] did not work', err);
            onError(getErrorText(err));
        }).finally(() => setIsBusy(false));
    }, [ api, onError, request.Id ]);
    const onApprove = useCallback(() => run(approveRequest), [ run ]);
    const onDecline = useCallback(() => run(declineRequest), [ run ]);
    const onRemove = useCallback(() => run(removeRequest), [ run ]);

    const isMine = request.UserId === user?.Id;
    const canAnswer = request.State === 'Waiting' && !!user?.Policy?.IsAdministrator;
    const isDownloading = request.State === 'OnItsWay' && typeof request.Progress === 'number';
    const details = [
        request.Year,
        request.Kind === 'Series' && request.Seasons !== 'All' && globalize.translate(`RequestSeasons${request.Seasons}`),
        !isMine && globalize.translate('RequestBy', request.UserName)
    ].filter(Boolean).join(', ');

    return (
        <Stack component='li' direction='row' spacing={2} sx={{ py: 1.5 }}>
            <div className='poster' style={{ width: '4.5em', flexShrink: 0 }}><MediaPoster title={request.Title} url={request.PosterUrl} /></div>
            <Stack sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'center' }}>
                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{request.Title}</Typography>
                <Typography variant='body2' sx={{ color: 'text.secondary' }}>{details}</Typography>
                {!canAnswer && <Typography variant='body2' sx={{ color: request.State === 'Arrived' ? 'success.light' : 'text.secondary' }}>{getStateText(request.State, request.Progress)}</Typography>}
                {isDownloading && <LinearProgress variant='determinate' value={request.Progress ?? 0} aria-label={request.Title} sx={{ mt: 1, maxWidth: '20em', borderRadius: 1 }} />}
                <Stack direction='row' spacing={1} sx={{ mt: 1 }}>
                    {canAnswer && <Button variant='contained' disabled={isBusy} onClick={onApprove} sx={{ minHeight: 44 }}>{globalize.translate('RequestApprove')}</Button>}
                    {canAnswer && <Button variant='text' color='inherit' disabled={isBusy} onClick={onDecline} sx={{ minHeight: 44 }}>{globalize.translate('RequestDecline')}</Button>}
                    {request.ItemId && <Button variant='contained' component={Link} to={`/details?id=${request.ItemId}`} sx={{ minHeight: 44 }}>{globalize.translate('RequestOpen')}</Button>}
                    {!canAnswer && (
                        <Button variant='text' color='inherit' disabled={isBusy} onClick={onRemove} sx={{ minHeight: 44, opacity: 0.75 }}>
                            {globalize.translate(request.State === 'Waiting' ? 'FriendTakeBack' : 'RequestForget')}
                        </Button>
                    )}
                </Stack>
            </Stack>
        </Stack>
    );
};

const SECTIONS: { title: string, has: (request: MediaRequest) => boolean }[] = [
    { title: 'RequestsWaiting', has: i => i.State === 'Waiting' },
    { title: 'RequestsOnTheirWay', has: i => i.State === 'OnItsWay' },
    { title: 'RequestsArrived', has: i => i.State === 'Arrived' },
    { title: 'RequestsDeclined', has: i => i.State === 'Declined' }
];

const Requests: FC = () => {
    const { api, user } = useApi();
    const { data: requests } = useRequests(true);
    const [ error, setError ] = useState<string>();
    const hasNews = requests?.Items.some(i => i.IsNews && i.UserId === user?.Id);

    useEffect(() => {
        if (!api || !hasNews) return;
        markRequestsSeen(api).catch((err: unknown) => console.warn('[Requests] could not remember that they were seen', err));
    }, [ api, hasNews ]);

    return (
        <Page id='requestsPage' className='mainAnimatedPage libraryPage' title={globalize.translate('Requests')} isBackButtonEnabled>
            <div className='socialPage' style={{ maxWidth: '45em' }}>
                <Typography variant='h1' sx={{ mb: 1, fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('Requests')}</Typography>
                {requests && (
                    <Typography sx={{ mb: 3, color: 'text.secondary' }}>
                        {globalize.translate(requests.IsAvailable ? 'RequestsHelp' : 'RequestsNotSet')}
                        {' '}
                        {requests.IsAvailable && <Link to='/search' style={{ color: 'inherit' }}>{globalize.translate('Search')}</Link>}
                        {!requests.IsAvailable && user?.Policy?.IsAdministrator && <Link to='/dashboard/apps' style={{ color: 'inherit' }}>{globalize.translate('RequestsSetUp')}</Link>}
                    </Typography>
                )}
                {error && <Alert severity='error' sx={{ mb: 2 }}>{error}</Alert>}
                {!requests && <LoadingComponent />}
                {requests?.IsAvailable && !requests.Items.length && <EmptyState title={globalize.translate('RequestsEmptyTitle')} />}
                {SECTIONS.map(({ title, has }) => {
                    const some = requests?.Items.filter(has) ?? [];
                    if (!some.length) return null;
                    return (
                        <Stack key={title} component='section' sx={{ mb: 4 }}>
                            <Typography variant='h2' sx={{ mb: 0.5, fontSize: '1.1rem', color: 'text.secondary' }}>{globalize.translate(title)}</Typography>
                            <Stack component='ul' sx={{ m: 0, p: 0, listStyle: 'none' }}>
                                {some.map(request => <RequestRow key={request.Id} request={request} onError={setError} />)}
                            </Stack>
                        </Stack>
                    );
                })}
            </div>
        </Page>
    );
};

export default Requests;
