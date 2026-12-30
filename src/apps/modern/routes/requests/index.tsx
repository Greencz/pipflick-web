import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { markRequestsSeen, useRequests } from 'apps/modern/features/requests/api';
import RequestRow from 'apps/modern/features/requests/RequestRow';
import RequestSettings from 'apps/modern/features/requests/RequestSettings';
import type { MediaRequest } from 'apps/modern/features/requests/types';
import { groupRequests } from 'apps/modern/features/requests/utils';
import EmptyState from 'components/EmptyState';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

const SECTIONS: { title: string, has: (request: MediaRequest) => boolean }[] = [
    { title: 'RequestsWaiting', has: i => i.State === 'Waiting' && i.Problem !== 'NoSpace' },
    { title: 'RequestsOnTheirWay', has: i => i.State === 'OnItsWay' || (i.State === 'Waiting' && i.Problem === 'NoSpace') },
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
                        {requests.IsAvailable && !!requests.Items.length && <Link to='/discover' style={{ color: 'inherit' }}>{globalize.translate('Discover')}</Link>}
                        {!requests.IsAvailable && user?.Policy?.IsAdministrator && <Link to='/dashboard/apps' style={{ color: 'inherit' }}>{globalize.translate('RequestsSetUp')}</Link>}
                    </Typography>
                )}
                {error && <Alert severity='error' sx={{ mb: 2 }}>{error}</Alert>}
                {!requests && <LoadingComponent />}
                {requests?.IsAvailable && !requests.Items.length && (
                    <EmptyState title={globalize.translate('RequestsEmptyTitle')}>
                        <Button component={Link} to='/discover' variant='contained' sx={{ minHeight: 48, px: 4 }}>{globalize.translate('Discover')}</Button>
                    </EmptyState>
                )}
                {SECTIONS.map(({ title, has }) => {
                    const some = requests?.Items.filter(has) ?? [];
                    if (!some.length) return null;
                    return (
                        <Stack key={title} component='section' sx={{ mb: 4 }}>
                            <Typography variant='h2' sx={{ mb: 0.5, fontSize: '1.1rem', color: 'text.secondary' }}>{globalize.translate(title)}</Typography>
                            <Stack component='ul' sx={{ m: 0, p: 0, listStyle: 'none' }}>
                                {groupRequests(some, user?.Policy?.IsAdministrator ? undefined : user?.Id).map(group => <RequestRow key={group[0].Id} group={group} onError={setError} />)}
                            </Stack>
                        </Stack>
                    );
                })}
                {requests?.IsAvailable && user?.Policy?.IsAdministrator && <RequestSettings />}
            </div>
        </Page>
    );
};

export default Requests;
