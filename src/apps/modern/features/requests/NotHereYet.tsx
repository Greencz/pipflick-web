import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useMediaSearch, useRequests } from './api';
import AskDialog from './AskDialog';
import FoundCard from './FoundCard';
import PosterPlaces from './PosterPlaces';
import type { FoundMedia } from './types';
import { withRequests } from './utils';

const FEW = 12;

/** Films and series the server does not have, below the ones it has. */
const NotHereYet: FC<{ term: string, isInPage?: boolean }> = ({ term, isInPage }) => {
    const { user } = useApi();
    const { data: requests } = useRequests(true);
    const { data, isLoading, isError } = useMediaSearch(term);
    const [ open, setOpen ] = useState<FoundMedia>();
    const [ isAll, setIsAll ] = useState(false);
    const onClose = useCallback(() => setOpen(undefined), []);
    const onAll = useCallback(() => setIsAll(true), []);

    // Nothing to download with, so nobody needs to know about it
    if (data && !data.IsAvailable) return null;

    const hasToWait = !!requests?.NeedsApproval && !user?.Policy?.IsAdministrator;
    const isIncomplete = isError || data?.IsIncomplete;
    if (data && !data.Items.length && !isIncomplete) return null;

    return (
        <section className={isInPage ? undefined : 'padded-left padded-right'} aria-labelledby='not-here-title'>
            <Typography id='not-here-title' variant='h2' className={isInPage ? undefined : 'sectionTitle'} sx={{ mb: 0.5, ...(isInPage && { fontSize: '1.25rem', fontWeight: 700 }) }}>{globalize.translate('RequestsNotHere')}</Typography>
            {!!data?.Items.length && <Typography sx={{ mb: 2, color: 'text.secondary' }}>{globalize.translate('RequestsNotHereHelp')}</Typography>}
            {isIncomplete && <Alert severity='warning' sx={{ mb: 2 }}>{globalize.translate('RequestsIncomplete')}</Alert>}
            <ul className='posterGrid' aria-busy={isLoading}>
                {isLoading && <PosterPlaces />}
                {data?.Items.filter((_, place) => isAll || place < FEW).map(media => (
                    <li key={`${media.Kind}${media.ExternalId}`}><FoundCard media={withRequests(media, requests?.Items, user?.Id)} hasToWait={hasToWait} onOpen={setOpen} /></li>
                ))}
            </ul>
            {!isAll && data && data.Items.length > FEW && (
                <Button variant='text' color='inherit' onClick={onAll} sx={{ mt: 2, minHeight: 44 }}>{globalize.translate('RequestsShowAll', data.Items.length)}</Button>
            )}
            {open && <AskDialog media={open} onClose={onClose} />}
        </section>
    );
};

export default NotHereYet;
