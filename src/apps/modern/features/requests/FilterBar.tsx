import Close from '@mui/icons-material/Close';
import Tune from '@mui/icons-material/Tune';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useMemo, useState } from 'react';

import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import ChoiceChip from './ChoiceChip';
import { type DiscoverFilters, FILM_LANGUAGES, type FilterName, FILTERS, getFilmLanguageName, getFilterText, isFilterFor, LENGTHS, RATINGS, YEARS } from './discoverFilters';
import type { DiscoverList, MediaKind } from './types';

const CHOICES = { years: YEARS, length: LENGTHS, rating: RATINGS };

interface FilterBarProps {
    filters: DiscoverFilters
    kind: MediaKind
    list: DiscoverList
    onChange: (name: FilterName, value?: string) => void
    onClear: () => void
}

type GroupName = keyof typeof CHOICES;

const FilterGroup: FC<{ name: GroupName, chosen?: string, onChange: FilterBarProps['onChange'] }> = ({ name, chosen, onChange }) => {
    const onChoose = useCallback((value?: string) => onChange(name, value), [ name, onChange ]);
    return (
        <Box role='group' aria-labelledby={`filter-${name}`} sx={{ mb: 2.5 }}>
            <Typography id={`filter-${name}`} sx={{ mb: 1, fontWeight: 600 }}>{globalize.translate(`DiscoverFilter${name}`)}</Typography>
            <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 1 }}>
                <ChoiceChip label={globalize.translate('DiscoverAny')} isChosen={!chosen} onChoose={onChoose} />
                {CHOICES[name].map(i => <ChoiceChip key={i} label={getFilterText(name, String(i))} value={String(i)} isChosen={String(i) === chosen} onChoose={onChoose} />)}
            </Stack>
        </Box>
    );
};

const FilterDialog: FC<FilterBarProps & { hasAny: boolean, onClose: () => void }> = ({ filters, kind, list, hasAny, onChange, onClear, onClose }) => {
    useBackToClose(true, onClose);
    const onLanguage = useCallback((event: ChangeEvent<HTMLInputElement>) => onChange('language', event.target.value || undefined), [ onChange ]);
    const languages = useMemo(() => (
        FILM_LANGUAGES.map(id => ({ id, name: getFilmLanguageName(id) })).sort((a, b) => a.name.localeCompare(b.name, globalize.getCurrentLocale() || 'en'))
    ), []);

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth='sm' aria-labelledby='filter-title'>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center', pl: 3, pr: 1, pt: 1.5 }}>
                <Typography id='filter-title' variant='h2' sx={{ flexGrow: 1, fontSize: '1.35rem', fontWeight: 700 }}>{globalize.translate('Filters')}</Typography>
                <IconButton onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            <DialogContent>
                {(Object.keys(CHOICES) as GroupName[]).filter(i => isFilterFor(i, kind, list)).map(i => (
                    <FilterGroup key={i} name={i} chosen={filters[i]?.toString()} onChange={onChange} />
                ))}
                <Typography component='label' htmlFor='filter-language' sx={{ display: 'block', mb: 1, fontWeight: 600 }}>{globalize.translate('DiscoverFilterlanguage')}</Typography>
                <TextField id='filter-language' select fullWidth hiddenLabel variant='filled' value={filters.language ?? ''} onChange={onLanguage} slotProps={{ select: { native: true }, htmlInput: { sx: { minHeight: 28 } } }}>
                    <option value=''>{globalize.translate('DiscoverAny')}</option>
                    {languages.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </TextField>
            </DialogContent>
            <Stack direction='row' spacing={1.5} sx={{ px: 3, pt: 1.5, pb: 2.5 }}>
                {hasAny && <Button variant='text' color='inherit' onClick={onClear} sx={{ minHeight: 48 }}>{globalize.translate('DiscoverClear')}</Button>}
                <Button variant='contained' onClick={onClose} sx={{ flexGrow: 1, minHeight: 48 }}>{globalize.translate(kind === 'Series' ? 'DiscoverShowSeries' : 'DiscoverShowFilms')}</Button>
            </Stack>
        </Dialog>
    );
};

const FilterChip: FC<{ name: FilterName, text: string, onChange: FilterBarProps['onChange'] }> = ({ name, text, onChange }) => {
    const onClick = useCallback(() => onChange(name), [ name, onChange ]);
    return (
        <Chip
            component='button'
            type='button'
            color='primary'
            icon={<Close />}
            label={text}
            aria-label={globalize.translate('DiscoverRemoveFilter', text)}
            onClick={onClick}
            sx={{ height: 44, px: 0.5, borderRadius: 999, fontSize: '0.95rem' }}
        />
    );
};

const getActive = (filters: DiscoverFilters, kind: MediaKind, list: DiscoverList) => FILTERS.filter(i => filters[i] && isFilterFor(i, kind, list));

/** Opens the filters, and says how many of them are on. */
export const FilterButton: FC<FilterBarProps> = props => {
    const [ isOpen, setIsOpen ] = useState(false);
    const onOpen = useCallback(() => setIsOpen(true), []);
    const onClose = useCallback(() => setIsOpen(false), []);
    const count = getActive(props.filters, props.kind, props.list).length;

    return (
        <>
            <Button variant='outlined' color='inherit' startIcon={<Tune />} onClick={onOpen} sx={{ flexShrink: 0, minHeight: 44, px: 2, borderRadius: 999, borderColor: 'rgba(255, 255, 255, .28)' }}>
                {count ? globalize.translate('DiscoverFiltersOn', count) : globalize.translate('Filters')}
            </Button>
            {isOpen && <FilterDialog {...props} hasAny={!!count} onClose={onClose} />}
        </>
    );
};

/** The filters that are on. One press turns one of them off. */
export const ActiveFilters: FC<FilterBarProps> = ({ filters, kind, list, onChange, onClear }) => {
    const active = getActive(filters, kind, list);
    if (!active.length) return null;
    return (
        <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 1, mt: -0.5, mb: 2 }}>
            {active.map(i => <FilterChip key={i} name={i} text={i === 'rating' ? globalize.translate('DiscoverRated', filters.rating) : getFilterText(i, String(filters[i]))} onChange={onChange} />)}
            {active.length > 1 && <Button variant='text' color='inherit' onClick={onClear} sx={{ minHeight: 44 }}>{globalize.translate('DiscoverClear')}</Button>}
        </Stack>
    );
};
