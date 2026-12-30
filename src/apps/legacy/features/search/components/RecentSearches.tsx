import History from '@mui/icons-material/History';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import React, { type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { clearRecentSearches, getRecentSearches } from '../utils/recentSearches';

interface RecentSearchesProps {
    onSearch: (term: string) => void
}

const Term: FC<RecentSearchesProps & { term: string }> = ({ term, onSearch }) => {
    const onClick = useCallback(() => onSearch(term), [ onSearch, term ]);
    return <li><Chip icon={<History />} label={term} variant='outlined' onClick={onClick} sx={{ minHeight: 40, maxWidth: '100%', borderRadius: 999 }} /></li>;
};

/** One press searches for it again. */
const RecentSearches: FC<RecentSearchesProps> = ({ onSearch }) => {
    const { user } = useApi();
    const [ isCleared, setIsCleared ] = useState(false);
    const terms = isCleared ? [] : getRecentSearches(user?.Id);

    const onClear = useCallback(() => {
        clearRecentSearches(user?.Id);
        setIsCleared(true);
    }, [ user?.Id ]);

    if (!terms.length) return null;

    return (
        <section className='recentSearches padded-left padded-right'>
            <div className='recentSearches-head'>
                <h2 className='sectionTitle'>{globalize.translate('SearchRecent')}</h2>
                <Button variant='text' onClick={onClear} sx={{ minHeight: 44 }}>{globalize.translate('SearchRecentClear')}</Button>
            </div>
            <ul>{terms.map(term => <Term key={term} term={term} onSearch={onSearch} />)}</ul>
        </section>
    );
};

export default RecentSearches;
