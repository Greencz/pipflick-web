import type { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import React, { type FC, type MouseEvent, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebounceValue } from 'usehooks-ts';

import RecentSearches from 'apps/legacy/features/search/components/RecentSearches';
import SearchFields from 'apps/legacy/features/search/components/SearchFields';
import SearchResults from 'apps/legacy/features/search/components/SearchResults';
import SearchSuggestions from 'apps/legacy/features/search/components/SearchSuggestions';
import { addRecentSearch } from 'apps/legacy/features/search/utils/recentSearches';
import NotHereYet from 'apps/modern/features/requests/NotHereYet';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import useSearchParam from 'hooks/useSearchParam';
import globalize from 'lib/globalize';

const COLLECTION_TYPE_PARAM = 'collectionType';
const PARENT_ID_PARAM = 'parentId';
const QUERY_PARAM = 'query';

const Search: FC = () => {
    const [searchParams] = useSearchParams();
    const parentIdQuery = searchParams.get(PARENT_ID_PARAM) || undefined;
    const collectionTypeQuery = (searchParams.get(COLLECTION_TYPE_PARAM) || undefined) as CollectionType | undefined;
    const [ query, setQuery ] = useSearchParam(QUERY_PARAM);
    const [debouncedQuery] = useDebounceValue(query, 500);
    const { user } = useApi();

    const onEnter = useCallback(() => addRecentSearch(user?.Id, query), [ query, user?.Id ]);
    // Opening something says that this was what they were looking for
    const onResultsClick = useCallback((e: MouseEvent) => {
        if ((e.target as Element).closest('a, button, .card')) addRecentSearch(user?.Id, query);
    }, [ query, user?.Id ]);

    return (
        <Page
            id='searchPage'
            title={globalize.translate('Search')}
            className='mainAnimatedPage libraryPage allLibraryPage noSecondaryNavPage'
        >
            <SearchFields query={query} onSearch={setQuery} onEnter={onEnter} />
            {!debouncedQuery ? (
                <>
                    <RecentSearches onSearch={setQuery} />
                    <SearchSuggestions parentId={parentIdQuery} />
                </>
            ) : (
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- only looks on, the buttons in it do the work
                <div onClickCapture={onResultsClick}>
                    <SearchResults
                        parentId={parentIdQuery}
                        collectionType={collectionTypeQuery}
                        query={debouncedQuery}
                    />
                    {!parentIdQuery && !collectionTypeQuery && <NotHereYet key={debouncedQuery} term={debouncedQuery.trim()} />}
                </div>
            )}
        </Page>
    );
};

export default Search;
