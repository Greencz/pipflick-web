import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Checkbox from '@mui/material/Checkbox';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import PersonDot from './PersonDot';
import type { WatchPerson } from './types';

interface PersonRowProps {
    person: WatchPerson
    isSelected: boolean
    onToggle: (id: string) => void
}

const PersonRow: FC<PersonRowProps> = ({ person, isSelected, onToggle }) => {
    const onClick = useCallback(() => onToggle(person.Id), [ onToggle, person.Id ]);
    return (
        <ButtonBase
            onClick={onClick}
            role='checkbox'
            aria-checked={isSelected}
            sx={{ justifyContent: 'flex-start', gap: 1.5, width: '100%', minHeight: 56, px: 1, borderRadius: 2, textAlign: 'left', font: 'inherit' }}
        >
            <PersonDot name={person.Name} />
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography noWrap>{person.Name}</Typography>
                {person.IsOnline && (
                    <Typography variant='body2' sx={{ color: 'success.light' }}>{globalize.translate('WatchTogetherOnline')}</Typography>
                )}
            </Box>
            <Checkbox checked={isSelected} tabIndex={-1} disableRipple slotProps={{ input: { 'aria-hidden': true } }} />
        </ButtonBase>
    );
};

interface PeoplePickerProps {
    people: WatchPerson[]
    selected: string[]
    onChange: (selected: string[]) => void
}

const PeoplePicker: FC<PeoplePickerProps> = ({ people, selected, onChange }) => {
    const onToggle = useCallback((id: string) => {
        onChange(selected.includes(id) ? selected.filter(i => i !== id) : [ ...selected, id ]);
    }, [ onChange, selected ]);

    if (!people.length) {
        return <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('WatchTogetherNobody')}</Typography>;
    }

    return (
        <Stack sx={{ mx: -1 }}>
            {people.map(person => (
                <PersonRow key={person.Id} person={person} isSelected={selected.includes(person.Id)} onToggle={onToggle} />
            ))}
        </Stack>
    );
};

export default PeoplePicker;
