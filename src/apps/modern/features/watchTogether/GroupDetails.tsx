import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { inviteToGroup, leaveGroup, refreshGroups, updateGroup, useWatchPeople } from './api';
import PeoplePicker from './PeoplePicker';
import PersonDot from './PersonDot';
import type { BehindMode, WatchGroup, WatchGroupMember } from './types';

const BEHIND_MODES: { mode: BehindMode, label: string, help: string }[] = [
    { mode: 'PauseEveryone', label: 'WatchTogetherPauseEveryone', help: 'WatchTogetherPauseEveryoneHelp' },
    { mode: 'CatchUp', label: 'WatchTogetherCatchUp', help: 'WatchTogetherCatchUpHelp' },
    { mode: 'ShowOnly', label: 'WatchTogetherShowOnly', help: 'WatchTogetherShowOnlyHelp' }
];

const getStatus = (member: WatchGroupMember) => {
    if (member.IsConnected) return 'WatchTogetherWatching';
    return member.IsJoined ? 'WatchTogetherAway' : 'WatchTogetherInvited';
};

interface GroupDetailsProps {
    group: WatchGroup
    onLeft: () => void
    onError: () => void
}

/** Who is in a group, its settings, and the way out. */
const GroupDetails: FC<GroupDetailsProps> = ({ group, onLeft, onError }) => {
    const { api, user } = useApi();
    const [ isInviting, setIsInviting ] = useState(false);
    const [ selected, setSelected ] = useState<string[]>([]);
    const [ isLeaving, setIsLeaving ] = useState(false);
    const [ name, setName ] = useState(group.Name ?? '');
    const { data: people = [] } = useWatchPeople(isInviting);

    const run = useCallback((action: Promise<unknown>) => (
        action.then(() => refreshGroups()).catch(err => {
            console.error('[WatchTogether] change failed', err);
            onError();
        })
    ), [ onError ]);

    const onModeChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        void run(updateGroup(api!, group.Id, group.Name ?? null, e.target.value as BehindMode));
    }, [ api, group, run ]);
    const onNameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setName(e.target.value), []);
    const onNameBlur = useCallback(() => {
        if (name.trim() !== (group.Name ?? '')) void run(updateGroup(api!, group.Id, name.trim() || null, group.BehindMode));
    }, [ api, group, name, run ]);
    const onInviteClick = useCallback(() => {
        if (!isInviting) {
            setIsInviting(true);
            return;
        }
        void run(inviteToGroup(api!, group.Id, selected)).then(() => {
            setIsInviting(false);
            setSelected([]);
        });
    }, [ api, group.Id, isInviting, run, selected ]);
    const onLeaveClick = useCallback(() => {
        if (!isLeaving) {
            setIsLeaving(true);
            return;
        }
        void run(leaveGroup(api!, group.Id)).then(onLeft);
    }, [ api, group.Id, isLeaving, onLeft, run ]);

    return (
        <Stack spacing={3}>
            <Stack spacing={1.5}>
                {group.Members.map(member => (
                    <Stack key={member.UserId} direction='row' spacing={1.5} sx={{ alignItems: 'center' }}>
                        <PersonDot name={member.Name} color={member.Color} isDimmed={!member.IsConnected} />
                        <Typography noWrap sx={{ flexGrow: 1 }}>
                            {member.UserId === user?.Id ? globalize.translate('WatchTogetherYou', member.Name) : member.Name}
                        </Typography>
                        <Typography variant='body2' sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
                            {globalize.translate(getStatus(member))}
                        </Typography>
                    </Stack>
                ))}
            </Stack>

            {isInviting && (
                <PeoplePicker
                    people={people.filter(person => group.Members.every(member => member.UserId !== person.Id))}
                    selected={selected}
                    onChange={setSelected}
                />
            )}
            <Button variant='outlined' size='large' onClick={onInviteClick} disabled={isInviting && !selected.length} sx={{ minHeight: 48 }}>
                {globalize.translate(isInviting ? 'WatchTogetherSendInvite' : 'WatchTogetherInvite')}
            </Button>

            <FormControl>
                <FormLabel id='watch-together-behind'>{globalize.translate('WatchTogetherBehind')}</FormLabel>
                <RadioGroup aria-labelledby='watch-together-behind' value={group.BehindMode} onChange={onModeChange}>
                    {BEHIND_MODES.map(({ mode, label, help }) => (
                        <FormControlLabel
                            key={mode}
                            value={mode}
                            control={<Radio />}
                            sx={{ alignItems: 'flex-start', mt: 1 }}
                            label={
                                <>
                                    <Typography sx={{ mt: 1 }}>{globalize.translate(label)}</Typography>
                                    <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate(help)}</Typography>
                                </>
                            }
                        />
                    ))}
                </RadioGroup>
            </FormControl>

            <TextField
                label={globalize.translate('WatchTogetherName')}
                value={name}
                onChange={onNameChange}
                onBlur={onNameBlur}
                slotProps={{ htmlInput: { maxLength: 100 } }}
            />

            <Button color='error' variant={isLeaving ? 'contained' : 'text'} size='large' onClick={onLeaveClick} sx={{ minHeight: 48, ...(isLeaving ? {} : { color: '#ff9a92' }) }}>
                {globalize.translate(isLeaving ? 'WatchTogetherLeaveSure' : 'WatchTogetherLeave')}
            </Button>
        </Stack>
    );
};

export default GroupDetails;
