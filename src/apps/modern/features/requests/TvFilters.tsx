import Tune from '@mui/icons-material/Tune';
import Button from '@mui/material/Button';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import ChoiceChip from './ChoiceChip';
import type { DiscoverList, MediaKind } from './types';

const COMEDY = '35';
/** The film database has one for the films a family watches, and one for the series of children. */
const FOR_CHILDREN: Record<MediaKind, string> = { Movie: '10751', Series: '10762' };
const LISTS: DiscoverList[] = [ 'Popular', 'New' ];

interface TvFiltersProps {
    kind: MediaKind
    list: DiscoverList
    genre?: number
    isOpen: boolean
    onToggle: () => void
    onChange: (values: { list?: string, genre?: string }) => void
}

/** What most people want, within a few presses of the remote control. Everything else is behind the last one. */
const TvFilters: FC<TvFiltersProps> = ({ kind, list, genre, isOpen, onToggle, onChange }) => {
    const onList = useCallback((value?: string) => onChange({ list: value, genre: undefined }), [ onChange ]);
    const onGenre = useCallback((value?: string) => onChange({ genre: value }), [ onChange ]);
    const chosen = String(genre ?? '');
    return (
        <div className='chipRow' role='group' aria-label={globalize.translate('DiscoverWhich')}>
            {LISTS.map(i => <ChoiceChip key={i} label={globalize.translate(`Discover${i}`)} value={i} isChosen={!genre && list === i} onChoose={onList} />)}
            <ChoiceChip label={globalize.translate('DiscoverComedy')} value={COMEDY} isChosen={chosen === COMEDY} onChoose={onGenre} />
            <ChoiceChip label={globalize.translate('DiscoverForChildren')} value={FOR_CHILDREN[kind]} isChosen={chosen === FOR_CHILDREN[kind]} onChoose={onGenre} />
            <Button variant='outlined' color='inherit' startIcon={<Tune />} aria-expanded={isOpen} onClick={onToggle} sx={{ minHeight: 44, px: 2, borderRadius: 999, borderColor: 'rgba(255, 255, 255, .28)' }}>
                {globalize.translate(isOpen ? 'DiscoverFewerFilters' : 'DiscoverMoreFilters')}
            </Button>
        </div>
    );
};

export default TvFilters;
