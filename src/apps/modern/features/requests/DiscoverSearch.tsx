import Clear from '@mui/icons-material/Clear';
import Search from '@mui/icons-material/Search';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import React, { type ChangeEvent, type FC, useCallback, useRef } from 'react';

import EmptyState from 'components/EmptyState';
import globalize from 'lib/globalize';

import { useHereSearch, useMediaSearch } from './api';
import HereAlready from './HereAlready';
import NotHereYet from './NotHereYet';

interface SearchFieldProps {
    text: string
    onText: (text: string) => void
}

/** Stays where it is, whatever is shown below it. */
export const SearchField: FC<SearchFieldProps> = ({ text, onText }) => {
    const input = useRef<HTMLInputElement>(null);
    const onChange = useCallback((event: ChangeEvent<HTMLInputElement>) => onText(event.target.value), [ onText ]);
    const onClear = useCallback(() => {
        onText('');
        input.current?.focus();
    }, [ onText ]);

    return (
        <TextField
            fullWidth
            hiddenLabel
            type='text'
            value={text}
            onChange={onChange}
            inputRef={input}
            placeholder={globalize.translate('DiscoverSearch')}
            slotProps={{
                htmlInput: { 'aria-label': globalize.translate('DiscoverSearch'), enterKeyHint: 'search', autoComplete: 'off', maxLength: 100 },
                input: {
                    startAdornment: <InputAdornment position='start'><Search /></InputAdornment>,
                    endAdornment: text ? <IconButton edge='end' onClick={onClear} aria-label={globalize.translate('DiscoverSearchClear')} sx={{ width: 44, height: 44 }}><Clear /></IconButton> : undefined
                }
            }}
            sx={{ mb: 1.5 }}
        />
    );
};

/** What is here with that title, and what could be asked for. */
export const SearchResults: FC<{ term: string }> = ({ term }) => {
    const here = useHereSearch(term);
    const found = useMediaSearch(term);
    const isEmpty = here.data && !here.data.length && found.data && !found.data.Items.length && !found.data.IsIncomplete;

    return (
        <div role='region' aria-label={globalize.translate('SearchResults')}>
            {!!here.data?.length && <HereAlready items={here.data} />}
            {isEmpty ? <EmptyState title={globalize.translate('DiscoverSearchNothing', term)}><p>{globalize.translate('DiscoverSearchEmpty')}</p></EmptyState> : <NotHereYet key={term} term={term} isInPage />}
        </div>
    );
};
