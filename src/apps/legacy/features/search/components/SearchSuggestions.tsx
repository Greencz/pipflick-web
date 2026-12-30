import React, { type FC } from 'react';

import { CardShape } from 'components/cardbuilder/utils/shape';
import Loading from 'components/loading/LoadingComponent';
import globalize from 'lib/globalize';
import type { CardOptions } from 'types/cardOptions';

import { useSearchSuggestions } from '../api/useSearchSuggestions';
import SearchResultsRow from './SearchResultsRow';

const CARD_OPTIONS: CardOptions = {
    shape: CardShape.Portrait,
    scalable: true,
    showTitle: true,
    showYear: true,
    overlayText: false,
    centerText: true,
    allowBottomPadding: false
};

interface SearchSuggestionsProps {
    parentId?: string | null
}

const SearchSuggestions: FC<SearchSuggestionsProps> = ({ parentId }) => {
    const { data: suggestions, isPending } = useSearchSuggestions(parentId || undefined);

    if (isPending) return <Loading />;
    if (!suggestions?.length) return null;

    return <SearchResultsRow isGrid title={globalize.translate('Suggestions')} items={suggestions} cardOptions={CARD_OPTIONS} />;
};

export default SearchSuggestions;
