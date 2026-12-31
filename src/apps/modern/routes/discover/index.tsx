import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import React, { type FC, type SyntheticEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDebounceValue } from 'usehooks-ts';

import { useDiscover, useRequests } from 'apps/modern/features/requests/api';
import AskDialog from 'apps/modern/features/requests/AskDialog';
import ChoiceChip from 'apps/modern/features/requests/ChoiceChip';
import { type FilterName, FILTERS, keepChoice, readChoice, readFilters, toQuery } from 'apps/modern/features/requests/discoverFilters';
import { SearchField, SearchResults } from 'apps/modern/features/requests/DiscoverSearch';
import { ActiveFilters, FilterButton } from 'apps/modern/features/requests/FilterBar';
import FoundCard from 'apps/modern/features/requests/FoundCard';
import OnTheirWay from 'apps/modern/features/requests/OnTheirWay';
import PosterPlaces from 'apps/modern/features/requests/PosterPlaces';
import TvFilters from 'apps/modern/features/requests/TvFilters';
import type { DiscoverList, FoundMedia, MediaKind } from 'apps/modern/features/requests/types';
import { getGenreName, withRequests } from 'apps/modern/features/requests/utils';
import EmptyState from 'components/EmptyState';
import layoutManager from 'components/layoutManager';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

const LISTS: DiscoverList[] = [ 'Popular', 'New', 'ComingSoon' ];
const SEARCH = 'search';

/** A phone held sideways has little room above the first posters. */
const LOW_SCREEN = '@media (max-height: 500px)';

/** Everything that is chosen stands in the address, and is there again the next time. */
const useChoice = () => {
    const { user } = useApi();
    const [ searchParams, setSearchParams ] = useSearchParams();
    const isRead = useRef(false);

    useEffect(() => {
        if (!user?.Id || isRead.current) return;
        isRead.current = true;
        const last = readChoice(user.Id);
        if (last && !searchParams.size) setSearchParams(last, { replace: true });
    }, [ searchParams, setSearchParams, user?.Id ]);

    const change = useCallback((values: Record<string, string | undefined>, replace = true) => {
        setSearchParams(before => {
            const next = new URLSearchParams(before);
            for (const [ name, value ] of Object.entries(values)) {
                if (value) next.set(name, value);
                else next.delete(name);
            }
            if (user?.Id) keepChoice(user.Id, next);
            return next;
        }, { replace });
    }, [ setSearchParams, user?.Id ]);

    return { searchParams, change };
};

/** Films and series that are not here, for people without a title in mind. */
const Discover: FC = () => {
    const { user } = useApi();
    const { searchParams, change } = useChoice();
    const { data: requests } = useRequests(true);
    const [ open, setOpen ] = useState<FoundMedia>();
    /** Whether a TV shows everything there is to choose from, and not only what most people want. */
    const [ areFiltersOpen, setAreFiltersOpen ] = useState(false);

    const kinds: MediaKind[] = requests?.Kinds ?? [ 'Movie', 'Series' ];
    const wanted: MediaKind = searchParams.get('kind') === 'Series' ? 'Series' : 'Movie';
    const kind = kinds.length && !kinds.includes(wanted) ? kinds[0] : wanted;
    const list = LISTS.find(i => i === searchParams.get('list')) ?? 'Popular';
    const genre = Number(searchParams.get('genre')) || undefined;
    const filters = readFilters(searchParams);
    const hasFilter = !!genre || Object.keys(toQuery(filters, kind, list)).length > 0;
    const text = searchParams.get(SEARCH) ?? '';
    const [ term ] = useDebounceValue(text.trim(), 400);
    const isSearching = text.trim().length > 1;
    const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useDiscover(kind, list, genre, toQuery(filters, kind, list), !isSearching);

    const pages = data?.pages;
    const genres = pages?.[0]?.Genres ?? [];
    // Titles move between the pages from day to day
    const items = useMemo(() => [ ...new Map(pages?.flatMap(i => i.Items).map(i => [ i.ExternalId, i ])).values() ], [ pages ]);
    const current = open && (items.find(i => i.ExternalId === open.ExternalId && i.Kind === open.Kind) ?? open);
    const isSilent = isError || pages?.some(i => !i.IsAnswering);
    const hasToWait = !!requests?.NeedsApproval && !user?.Policy?.IsAdministrator;

    // Films and series have different genres
    const onKind = useCallback((_: SyntheticEvent, value: string) => change({ kind: value, genre: undefined }), [ change ]);
    const onList = useCallback((_: SyntheticEvent, value: string) => change({ list: value }), [ change ]);
    const onGenre = useCallback((id?: string) => change({ genre: id }), [ change ]);
    const onFilter = useCallback((name: FilterName, value?: string) => change({ [name]: value }), [ change ]);
    const onClear = useCallback(() => change(Object.fromEntries([ 'genre', ...FILTERS ].map(i => [ i, undefined ]))), [ change ]);
    // The first letter is a step of its own, so Back leads from what was found to the posters
    const onText = useCallback((value: string) => change({ [SEARCH]: value }, !!text || !value), [ change, text ]);
    const onMore = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);
    const onClose = useCallback(() => setOpen(undefined), []);
    const onToggleFilters = useCallback(() => setAreFiltersOpen(i => !i), []);
    const areAllShown = !layoutManager.tv || areFiltersOpen || isSearching;

    return (
        <Page id='discoverPage' className='mainAnimatedPage libraryPage' title={globalize.translate('Discover')} isBackButtonEnabled>
            <div className='socialPage'>
                <Stack direction='row' spacing={2} sx={{ alignItems: 'baseline', justifyContent: 'space-between', [LOW_SCREEN]: { display: 'none' } }}>
                    <Typography variant='h1' sx={{ fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('Discover')}</Typography>
                    <Link to='/requests' style={{ color: 'inherit', display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>{globalize.translate('Requests')}</Link>
                </Stack>
                {!layoutManager.tv && <Typography sx={{ mb: 1.5, color: 'text.secondary', [LOW_SCREEN]: { display: 'none' } }}>{globalize.translate('DiscoverHelp')}</Typography>}
                {requests && !requests.IsAvailable && <EmptyState title={globalize.translate('RequestsNotSet')} />}
                {(!requests || requests.IsAvailable) && (
                    <>
                        {!isSearching && <OnTheirWay requests={requests?.Items} />}
                        {layoutManager.tv && !isSearching && <TvFilters kind={kind} list={list} genre={genre} isOpen={areFiltersOpen} onToggle={onToggleFilters} onChange={change} />}
                        {areAllShown && <SearchField text={text} onText={onText} />}
                        {isSearching && term.length > 1 && <SearchResults term={term} />}
                        {!isSearching && (
                            <>
                                {areAllShown && (
                                    <>
                                        <Box sx={{ mb: 1.5, [LOW_SCREEN]: { display: 'flex', flexWrap: 'wrap', columnGap: 3, mb: 0.5 } }}>
                                            {kinds.length > 1 && (
                                                <Tabs value={kind} onChange={onKind} aria-label={globalize.translate('Discover')} sx={{ minHeight: 48 }}>
                                                    <Tab value='Movie' label={globalize.translate('RequestFilms')} sx={{ minHeight: 48 }} />
                                                    <Tab value='Series' label={globalize.translate('Series')} sx={{ minHeight: 48 }} />
                                                </Tabs>
                                            )}
                                            <Tabs value={list} onChange={onList} variant='scrollable' scrollButtons={false} aria-label={globalize.translate('DiscoverWhich')} sx={{ minHeight: 48 }}>
                                                {LISTS.map(i => <Tab key={i} value={i} label={globalize.translate(`Discover${i}`)} sx={{ minHeight: 48 }} />)}
                                            </Tabs>
                                            <Box component={Link} to='/requests' sx={{ display: 'none', [LOW_SCREEN]: { display: 'inline-flex', alignItems: 'center', minHeight: 44, ml: 'auto', color: 'inherit' } }}>{globalize.translate('Requests')}</Box>
                                        </Box>
                                        <div className='chipRow' role='group' aria-label={globalize.translate('Genres')}>
                                            <FilterButton filters={filters} kind={kind} list={list} onChange={onFilter} onClear={onClear} />
                                            {!!genres.length && <ChoiceChip label={globalize.translate('DiscoverAllGenres')} isChosen={!genre} onChoose={onGenre} />}
                                            {genres.map(i => <ChoiceChip key={i.Id} label={getGenreName(i)} value={String(i.Id)} isChosen={i.Id === genre} onChoose={onGenre} />)}
                                        </div>
                                    </>
                                )}
                                <ActiveFilters filters={filters} kind={kind} list={list} onChange={onFilter} onClear={onClear} />
                                {isSilent && <Alert severity='warning' sx={{ mb: 2 }}>{globalize.translate('DiscoverSilent')}</Alert>}
                                <ul className='posterGrid' data-tv-rows aria-busy={isLoading}>
                                    {isLoading && <PosterPlaces />}
                                    {items.map(media => <li key={media.ExternalId}><FoundCard media={withRequests(media, requests?.Items, user?.Id)} hasToWait={hasToWait} onOpen={setOpen} /></li>)}
                                </ul>
                                {!isLoading && !isSilent && !items.length && !hasNextPage && (
                                    <EmptyState title={globalize.translate(hasFilter ? 'DiscoverEmptyFilter' : 'DiscoverEmpty')}>
                                        {hasFilter && <Button variant='outlined' color='inherit' onClick={onClear} sx={{ minHeight: 48, px: 3 }}>{globalize.translate('DiscoverClear')}</Button>}
                                    </EmptyState>
                                )}
                                {hasNextPage && (
                                    <Stack sx={{ alignItems: 'center', mt: 3 }}>
                                        <Button variant='contained' disabled={isFetchingNextPage} onClick={onMore} sx={{ minHeight: 48, px: 4 }}>{globalize.translate('DiscoverMore')}</Button>
                                    </Stack>
                                )}
                            </>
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
