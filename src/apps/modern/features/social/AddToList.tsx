import Check from '@mui/icons-material/Check';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import { type Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type FC, type ReactNode, useCallback, useState } from 'react';
import { useDebounceValue } from 'usehooks-ts';

import { useHereSearch, useMediaSearch, useRequests } from 'apps/modern/features/requests/api';
import { SearchField } from 'apps/modern/features/requests/DiscoverSearch';
import MediaPoster from 'apps/modern/features/requests/MediaPoster';
import PosterPlaces from 'apps/modern/features/requests/PosterPlaces';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import { isInList, saveToList, useSuggestions } from './api';
import { getPosterUrl } from './Poster';
import type { SaveableItem, SavedList } from './types';

interface PicksProps {
    list: SavedList
    onError: (hasFailed: boolean) => void
}

interface PickProps extends PicksProps {
    item: SaveableItem
    year?: number | null
    posterUrl?: string | null
}

/** A poster that is put on the list with one tap, and taken out with another. */
const Pick: FC<PickProps> = ({ list, item, year, posterUrl, onError }) => {
    const { api } = useApi();
    // Shows the new state at once, the answer of the server comes a moment later
    const [ wanted, setWanted ] = useState<boolean>();
    const isIn = wanted ?? isInList(list, item);

    const onClick = useCallback(() => {
        if (!api) return;
        onError(false);
        setWanted(!isIn);
        saveToList(api, list.Id, item, !isIn).catch((err: unknown) => {
            console.error('[AddToList] could not change the list', err);
            onError(true);
        }).finally(() => setWanted(undefined));
    }, [ api, isIn, item, list.Id, onError ]);

    return (
        <li>
            <ButtonBase
                className={isIn ? 'poster pickPoster is-picked' : 'poster pickPoster'}
                role='checkbox'
                aria-checked={isIn}
                aria-label={[ item.name, year ].filter(Boolean).join(', ')}
                onClick={onClick}
                disabled={wanted !== undefined}
                sx={{ display: 'block', width: '100%', textAlign: 'left', font: 'inherit', borderRadius: 2 }}
            >
                <MediaPoster title={item.name} url={posterUrl} />
                <span className='pickPoster-mark' aria-hidden>{isIn && <Check fontSize='small' />}</span>
                <span className='poster-title'>{item.name}</span>
                {year && <span className='poster-year'>{year}</span>}
            </ButtonBase>
        </li>
    );
};

const Part: FC<{ title: string, isLoading?: boolean, children?: ReactNode }> = ({ title, isLoading, children }) => (
    <section style={{ marginBottom: '1.75em' }}>
        <Typography variant='h3' sx={{ mb: 1.5, fontSize: '1.1rem', fontWeight: 700 }}>{globalize.translate(title)}</Typography>
        <ul className='posterGrid' aria-busy={isLoading}>{isLoading ? <PosterPlaces /> : children}</ul>
    </section>
);

const Suggestions: FC<PicksProps> = props => {
    const { api } = useApi();
    const { data, isPending } = useSuggestions();
    if (data && !data.length) return null;
    return (
        <Part title='ListAddIdeas' isLoading={isPending}>
            {data?.map(i => <Pick key={i.Id} {...props} item={{ id: i.Id, name: i.Name ?? '' }} year={i.ProductionYear} posterUrl={getPosterUrl(api, i)} />)}
        </Part>
    );
};

const Results: FC<PicksProps & { term: string }> = ({ term, ...props }) => {
    const { api } = useApi();
    const here = useHereSearch(term);
    const found = useMediaSearch(term);
    const { data: requests } = useRequests();
    // That search takes some seconds the first time
    const isLooking = found.isLoading && !!requests?.IsAvailable;
    // Without a way to get films nobody needs to know about those that are not here
    const wishes = found.data?.IsAvailable ? found.data.Items : [];
    const isDone = !here.isLoading && !found.isLoading;

    return (
        <div role='region' aria-label={globalize.translate('SearchResults')}>
            {(here.isLoading || !!here.data?.length) && (
                <Part title='DiscoverHere' isLoading={here.isLoading}>
                    {here.data?.map(i => <Pick key={i.Id} {...props} item={{ id: i.Id, name: i.Name ?? '' }} year={i.ProductionYear} posterUrl={getPosterUrl(api, i)} />)}
                </Part>
            )}
            {(isLooking || !!wishes.length) && (
                <Part title='RequestsNotHere' isLoading={isLooking}>
                    {wishes.map(i => <Pick key={`${i.Kind}${i.ExternalId}`} {...props} item={{ wish: i, name: i.Title }} year={i.Year} posterUrl={i.PosterUrl} />)}
                </Part>
            )}
            {(here.isError || found.isError || found.data?.IsIncomplete) && <Alert severity='warning' sx={{ mb: 2 }}>{globalize.translate('RequestsIncomplete')}</Alert>}
            {isDone && !here.isError && !here.data?.length && !wishes.length && <Typography sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>{globalize.translate('DiscoverSearchNothing', term)}</Typography>}
        </div>
    );
};

/** Looks for films and series and puts them on the list that is open, without going through their pages. */
const AddToList: FC<{ list: SavedList, onClose: () => void }> = ({ list, onClose }) => {
    const isSmallScreen = useMediaQuery((t: Theme) => t.breakpoints.down('sm'));
    const [ text, setText ] = useState('');
    const [ term ] = useDebounceValue(text.trim(), 400);
    const [ hasFailed, setHasFailed ] = useState(false);
    useBackToClose(true, onClose);

    return (
        <Dialog
            open
            onClose={onClose}
            fullWidth
            maxWidth='md'
            fullScreen={isSmallScreen}
            aria-labelledby='add-to-list-title'
            // The field stays where it is, whatever is found
            sx={{ '& .MuiDialog-paper:not(.MuiDialog-paperFullScreen)': { height: '80vh' } }}
        >
            <DialogContent>
                <Typography id='add-to-list-title' variant='h2' sx={{ mb: 2, fontSize: '1.25rem', fontWeight: 700 }}>{globalize.translate('ListAdd')}</Typography>
                <SearchField text={text} onText={setText} />
                {hasFailed && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('SocialFailed')}</Alert>}
                {text.trim().length > 1 && term.length > 1 ? <Results key={term} term={term} list={list} onError={setHasFailed} /> : <Suggestions list={list} onError={setHasFailed} />}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 1.5 }}>
                <Button variant='contained' fullWidth={isSmallScreen} onClick={onClose} sx={{ minHeight: 48, px: 4 }}>{globalize.translate('ListAddDone')}</Button>
            </DialogActions>
        </Dialog>
    );
};

export default AddToList;
