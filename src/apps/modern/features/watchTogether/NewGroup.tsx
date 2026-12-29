import Event from '@mui/icons-material/Event';
import QrCode2 from '@mui/icons-material/QrCode2';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { MAX_NAME } from './GroupName';
import PeoplePicker from './PeoplePicker';
import type { WatchGroup, WatchItem, WatchPerson } from './types';
import { findGroupOf, getGroupName, listNames } from './utils';

interface NewGroupProps {
    groups: WatchGroup[]
    /** Unknown until the server answered. */
    people?: WatchPerson[]
    item?: WatchItem
    isBusy: boolean
    onCreate: (userIds: string[], name: string) => void
    /** Together, but not now. */
    onPlan: (userIds: string[], name: string) => void
    /** Nobody to choose from, or not the right ones. */
    onCreateAlone: () => void
    /** They have a group already, so go on with that one. */
    onUse: (groupId: string) => void
}

/** Choose people, give it a name, create it. */
const NewGroup: FC<NewGroupProps> = ({ groups, people, item, isBusy, onCreate, onPlan, onCreateAlone, onUse }) => {
    const { user } = useApi();
    const [ selected, setSelected ] = useState<string[]>([]);
    const [ name, setName ] = useState('');
    const existing = findGroupOf(groups, selected, user?.Id);

    const onNameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setName(e.target.value), []);
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        if (!selected.length || isBusy) return;
        if (existing) onUse(existing.Id);
        else onCreate(selected, name.trim());
    }, [ existing, isBusy, name, onCreate, onUse, selected ]);

    const onPlanClick = useCallback(() => onPlan(selected, name.trim()), [ name, onPlan, selected ]);

    let label = item ? 'WatchTogetherCreateStart' : 'WatchTogetherMakeGroup';
    if (existing) label = item ? 'WatchTogetherStart' : 'WatchTogetherOpenGroup';

    return (
        <Stack component='form' spacing={2} onSubmit={onSubmit}>
            <Box>
                <Typography variant='h3' sx={{ mb: 1, fontSize: '1rem', color: 'text.secondary' }}>
                    {globalize.translate(groups.length ? 'WatchTogetherNewPeople' : 'WatchTogetherWho')}
                </Typography>
                {people && <PeoplePicker people={people} selected={selected} onChange={setSelected} />}
            </Box>
            {existing && <Typography>{globalize.translate('WatchTogetherHaveGroup', getGroupName(existing, user?.Id))}</Typography>}
            {selected.length > 0 && !existing && (
                <TextField
                    label={globalize.translate('WatchTogetherName')}
                    value={name}
                    onChange={onNameChange}
                    helperText={globalize.translate('WatchTogetherNameHelp', listNames((people ?? []).filter(i => selected.includes(i.Id)).map(i => i.Name)))}
                    slotProps={{ htmlInput: { maxLength: MAX_NAME } }}
                />
            )}
            {!!people?.length && (
                <Box>
                    <Button type='submit' fullWidth variant='contained' size='large' disabled={isBusy || !selected.length} sx={{ minHeight: 52 }}>
                        {globalize.translate(label)}
                    </Button>
                    {selected.length > 0 && (
                        <Button fullWidth variant='outlined' size='large' startIcon={<Event />} onClick={onPlanClick} disabled={isBusy} sx={{ mt: 1, minHeight: 48 }}>
                            {globalize.translate(existing ? 'Plan' : 'PlanLater')}
                        </Button>
                    )}
                    {!selected.length && (
                        <Typography variant='body2' sx={{ mt: 1, color: 'text.secondary', textAlign: 'center' }}>{globalize.translate('WatchTogetherPickFirst')}</Typography>
                    )}
                </Box>
            )}
            {!selected.length && (
                <Button variant='outlined' size='large' startIcon={<QrCode2 />} onClick={onCreateAlone} disabled={isBusy} sx={{ minHeight: 48 }}>
                    {globalize.translate('InvitationMakeGroup')}
                </Button>
            )}
        </Stack>
    );
};

export default NewGroup;
