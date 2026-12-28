import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useMemo, useState } from 'react';

import globalize from 'lib/globalize';

import PeoplePicker from '../watchTogether/PeoplePicker';

import { usePeople } from './api';
import type { SavedList } from './types';

interface ListFormProps {
    /** Leave it out to make a new one. */
    list?: SavedList
    buttonText: string
    onSave: (name: string, userIds: string[]) => Promise<void>
}

/** The name of a list and the friends in it. */
const ListForm: FC<ListFormProps> = ({ list, buttonText, onSave }) => {
    const { data: people } = usePeople();
    const [ name, setName ] = useState(list?.Name ?? '');
    const [ selected, setSelected ] = useState(() => list?.Members.filter(i => !i.IsOwner).map(i => i.UserId) ?? []);
    const [ isBusy, setIsBusy ] = useState(false);

    // Somebody who is in it already can stay without being a friend
    const choices = useMemo(() => {
        const friends = (people ?? []).filter(i => i.State === 'Friend');
        const others = (list?.Members ?? []).filter(i => !i.IsOwner && friends.every(friend => friend.Id !== i.UserId));
        return [ ...friends, ...others.map(i => ({ Id: i.UserId, Name: i.Name, IsOnline: false })) ];
    }, [ list, people ]);

    const onNameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setName(e.target.value), []);
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        setIsBusy(true);
        onSave(name, selected).catch(() => { /* the parent says so */ }).finally(() => setIsBusy(false));
    }, [ name, onSave, selected ]);

    return (
        <Stack component='form' spacing={2.5} onSubmit={onSubmit}>
            <TextField
                label={globalize.translate('ListName')}
                helperText={globalize.translate('ListNameHelp')}
                value={name}
                onChange={onNameChange}
                slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            {people && (
                <div>
                    <Typography component='h3' sx={{ mb: 0.5, color: 'text.secondary' }}>{globalize.translate('ListPeople')}</Typography>
                    <PeoplePicker people={choices} selected={selected} onChange={setSelected} />
                </div>
            )}
            <Button type='submit' variant='contained' size='large' disabled={isBusy} sx={{ minHeight: 48 }}>{buttonText}</Button>
        </Stack>
    );
};

export default ListForm;
