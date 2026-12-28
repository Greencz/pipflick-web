import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import type { WatchGroup } from './types';
import { getDefaultName } from './utils';

export const MAX_NAME = 100;

interface GroupNameProps {
    group: WatchGroup
    onSave: (name: string | null) => Promise<void>
}

/** The name of a group. Nothing changes until it is saved. */
const GroupName: FC<GroupNameProps> = ({ group, onSave }) => {
    const { user } = useApi();
    const [ name, setName ] = useState(group.Name ?? '');
    const [ isSaved, setIsSaved ] = useState(false);
    const isChanged = name.trim() !== (group.Name ?? '');

    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setName(e.target.value);
        setIsSaved(false);
    }, []);
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        if (isChanged) void onSave(name.trim() || null).then(() => setIsSaved(true));
    }, [ isChanged, name, onSave ]);

    return (
        <Stack component='form' direction='row' spacing={1} onSubmit={onSubmit} sx={{ alignItems: 'flex-start' }}>
            <TextField
                fullWidth
                label={globalize.translate('WatchTogetherName')}
                value={name}
                onChange={onChange}
                helperText={isSaved && !isChanged ?
                    globalize.translate('WatchTogetherNameSaved') :
                    globalize.translate('WatchTogetherNameHelp', getDefaultName(group, user?.Id))}
                slotProps={{ htmlInput: { maxLength: MAX_NAME }, formHelperText: { role: 'status' } }}
            />
            <Button type='submit' variant='contained' disabled={!isChanged} sx={{ flexShrink: 0, minHeight: 48 }}>
                {globalize.translate('Save')}
            </Button>
        </Stack>
    );
};

export default GroupName;
