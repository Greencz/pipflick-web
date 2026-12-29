import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import React, { type FC, type SyntheticEvent, useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { useDiscover, useRequests } from 'apps/modern/features/requests/api';
import AskDialog from 'apps/modern/features/requests/AskDialog';
import FoundCard from 'apps/modern/features/requests/FoundCard';
import OnTheirWay from 'apps/modern/features/requests/OnTheirWay';
import PosterPlaces from 'apps/modern/features/requests/PosterPlaces';
import type { DiscoverList, FoundMedia, Genre, MediaKind } from 'apps/modern/features/requests/types';
import { getGenreName, withRequests } from 'apps/modern/features/requests/utils';
import EmptyState from 'components/EmptyState';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

const LISTS: DiscoverList[] = [ 'Popular', 'New', 'ComingSoon' ];

const GenreChip: FC<{ genre?: Genre, isChosen: boolean, onChoose: (id?: number) => void }> = ({ genre, isChosen, onChoose }) => {
    const onClick = useCallback(() => onChoose(genre?.Id), [ genre?.Id, onChoose ]);
    return (
        <Chip
            component='button'
            type='button'
            label={genre ? getGenreName(genre) : globalize.translate('DiscoverAllGenres')}
            aria-pressed={isChosen}
            color={isChosen ? 'primary' : 'default'}
            onClick={onClick}
            sx={{ flexShrink: 0, height: 44, px: 0.75, borderRadius: 999, fontSize: '0.95rem' }}
        />
    );
};

/** Films and series that are not here, for people without a title in mind. */
const Discover: FC = () => {
    const { user } = useApi();
    const [ searchParams, setSearchParams ] = useSearchParams();
    const { data: requests } = useRequests(true);
    const [ open, setOpen ] = useState<FoundMedia>();

    const kinds: MediaKind[] = requests?.Kinds ?? [ 'Movie', 'Series' ];
    const wanted: MediaKind = searchParams.get('kind') === 'Series' ? 'Series' : 'Movie';
    const kind = kinds.length && !kinds.includes(wanted) ? kinds[0] : wanted;
    const list = LISTS.find(i => i === searchParams.get('list')) ?? 'Popular';
    const genre = Number(searchParams.get('genre')) || undefined;
    const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useDiscover(kind, list, genre);

    const pages = data?.pages;
    const genres = pages?.[0]?.Genres ?? [];
    // Titles move between the pages from day to day
    const items = useMemo(() => [ ...new Map(pages?.flatMap(i => i.Items).map(i => [ i.ExternalId, i ])).values() ], [ pages ]);
    const current = open && (items.find(i => i.ExternalId === open.ExternalId && i.Kind === open.Kind) ?? open);
    const isSilent = isError || pages?.some(i => !i.IsAnswering);
    const hasToWait = !!requests?.NeedsApproval && !user?.Policy?.IsAdministrator;

    const change = useCallback((name: string, value?: string) => {
        setSearchParams(before => {
            const next = new URLSearchParams(before);
            if (value) next.set(name, value);
            else next.delete(name);
            // Films and series have different genres
            if (name === 'kind') next.delete('genre');
            return next;
        }, { replace: true });
    }, [ setSearchParams ]);
    const onKind = useCallback((_: SyntheticEvent, value: string) => change('kind', value), [ change ]);
    const onList = useCallback((_: SyntheticEvent, value: string) => change('list', value), [ change ]);
    const onGenre = useCallback((id?: number) => change('genre', id ? String(id) : undefined), [ change ]);
    const onMore = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);
    const onClose = useCallback(() => setOpen(undefined), []);

    return (
        <Page id='discoverPage' className='mainAnimatedPage libraryPage' title={globalize.translate('Discover')} isBackButtonEnabled>
            <div className='socialPage'>
                <Stack direction='row' spacing={2} sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <Typography variant='h1' sx={{ fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('Discover')}</Typography>
                    <Link to='/requests' style={{ color: 'inherit', display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>{globalize.translate('Requests')}</Link>
                </Stack>
                <Typography sx={{ mb: 1.5, color: 'text.secondary' }}>{globalize.translate('DiscoverHelp')}</Typography>
                {requests && !requests.IsAvailable && <EmptyState title={globalize.translate('RequestsNotSet')} />}
                {(!requests || requests.IsAvailable) && (
                    <>
                        <OnTheirWay requests={requests?.Items} />
                        {kinds.length > 1 && (
                            <Tabs value={kind} onChange={onKind} aria-label={globalize.translate('Discover')} sx={{ minHeight: 48 }}>
                                <Tab value='Movie' label={globalize.translate('RequestFilms')} sx={{ minHeight: 48 }} />
                                <Tab value='Series' label={globalize.translate('Series')} sx={{ minHeight: 48 }} />
                            </Tabs>
                        )}
                        <Tabs value={list} onChange={onList} variant='scrollable' scrollButtons={false} aria-label={globalize.translate('DiscoverWhich')} sx={{ minHeight: 48, mb: 1.5 }}>
                            {LISTS.map(i => <Tab key={i} value={i} label={globalize.translate(`Discover${i}`)} sx={{ minHeight: 48 }} />)}
                        </Tabs>
                        <div className='chipRow' role='group' aria-label={globalize.translate('Genres')}>
                            {!!genres.length && <GenreChip isChosen={!genre} onChoose={onGenre} />}
                            {genres.map(i => <GenreChip key={i.Id} genre={i} isChosen={i.Id === genre} onChoose={onGenre} />)}
                        </div>
                        {isSilent && <Alert severity='warning' sx={{ mb: 2 }}>{globalize.translate('DiscoverSilent')}</Alert>}
                        <ul className='posterGrid' aria-busy={isLoading}>
                            {isLoading && <PosterPlaces />}
                            {items.map(media => <li key={media.ExternalId}><FoundCard media={withRequests(media, requests?.Items, user?.Id)} hasToWait={hasToWait} onOpen={setOpen} /></li>)}
                        </ul>
                        {!isLoading && !isSilent && !items.length && !hasNextPage && <EmptyState title={globalize.translate('DiscoverEmpty')} />}
                        {hasNextPage && (
                            <Stack sx={{ alignItems: 'center', mt: 3 }}>
                                <Button variant='contained' disabled={isFetchingNextPage} onClick={onMore} sx={{ minHeight: 48, px: 4 }}>{globalize.translate('DiscoverMore')}</Button>
                            </Stack>
                        )}
                        <Typography variant='body2' sx={{ mt: 4, color: 'text.secondary' }}>{globalize.translate('DiscoverSource')}</Typography>
                    </>
                )}
            </div>
            {current && <AskDialog media={current} onClose={onClose} />}
        </Page>
    );
};

export default Discover;
