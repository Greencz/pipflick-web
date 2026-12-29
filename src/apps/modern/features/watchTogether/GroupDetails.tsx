import AddLink from '@mui/icons-material/AddLink';
import Event from '@mui/icons-material/Event';
import HowToVote from '@mui/icons-material/HowToVote';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { inviteToGroup, leaveGroup, refreshGroups, updateGroup, useWatchPeople } from './api';
import GroupName from './GroupName';
import Invitations from './invitations/Invitations';
import { useSlots } from './links/slots';
import UpNext from './links/UpNext';
import PeoplePicker from './PeoplePicker';
import PersonDot from './PersonDot';
import PlanCard from './plan/PlanCard';
import type { BehindMode, WatchGroup, WatchGroupMember, WatchItem } from './types';
import { getStartLabel, isOthersLive, listNames } from './utils';

const BEHIND_MODES: { mode: BehindMode, label: string, help: string }[] = [
    { mode: 'PauseEveryone', label: 'WatchTogetherPauseEveryone', help: 'WatchTogetherPauseEveryoneHelp' },
    { mode: 'CatchUp', label: 'WatchTogetherCatchUp', help: 'WatchTogetherCatchUpHelp' },
    { mode: 'ShowOnly', label: 'WatchTogetherShowOnly', help: 'WatchTogetherShowOnlyHelp' }
];

/** What to say beside somebody. Whoever looks at this knows about themselves, and while nothing plays nobody is missing. */
const getStatus = (member: WatchGroupMember, isLive: boolean, userId?: string) => {
    if (member.IsConnected) return isLive ? 'WatchTogetherWatching' : 'WatchTogetherHere';
    if (!member.IsJoined) return 'WatchTogetherInvited';
    return isLive && member.UserId !== userId ? 'WatchTogetherAway' : undefined;
};

interface GroupDetailsProps {
    group: WatchGroup
    item?: WatchItem
    /** It was created a moment ago. */
    isNew: boolean
    /** Open it with an invitation to share. */
    isInvitationWanted?: boolean
    isConnected: boolean
    isBusy: boolean
    onStart: (groupId: string, item?: WatchItem) => void
    onChooseFilm: () => void
    /** Asks for an address. */
    onLink: () => void
    /** Lets everybody vote about what to watch. */
    onChoose: () => void
    /** Sets a day and a time, or changes them. */
    onPlan: () => void
    onLeft: () => void
    onError: () => void
}

/** Starts, joins or goes on, or leads to a film. */
const MainButton: FC<Pick<GroupDetailsProps, 'group' | 'item' | 'isBusy' | 'onStart' | 'onChooseFilm'>> = ({ group, item, isBusy, onStart, onChooseFilm }) => {
    const { user } = useApi();
    const onStartClick = useCallback(() => onStart(group.Id, item), [ group.Id, item, onStart ]);
    const label = getStartLabel(group, item, user?.Id);
    // What was planned is what comes next, except for joining those who watch already
    const isSecond = !!group.Plan && !item && !isOthersLive(group, user?.Id);
    const look = { variant: isSecond ? 'outlined' : 'contained', size: 'large', sx: { minHeight: isSecond ? 48 : 52 } } as const;
    if (label) return <Button {...look} onClick={onStartClick} disabled={isBusy}>{globalize.translate(label)}</Button>;
    return (
        <Stack spacing={1}>
            <Button {...look} onClick={onChooseFilm}>{globalize.translate('WatchTogetherChooseFilm')}</Button>
            <Typography variant='body2' sx={{ color: 'text.secondary', textAlign: 'center' }}>{globalize.translate('WatchTogetherChooseFilmHelp')}</Typography>
        </Stack>
    );
};

/** Who is in a group, its settings, and the way out. */
const GroupDetails: FC<GroupDetailsProps> = ({ group, item, isNew, isInvitationWanted, isConnected, isBusy, onStart, onChooseFilm, onLink, onChoose, onPlan, onLeft, onError }) => {
    const { api, user } = useApi();
    const [ isInviting, setIsInviting ] = useState(false);
    const [ selected, setSelected ] = useState<string[]>([]);
    const [ isLeaving, setIsLeaving ] = useState(false);
    const { panel } = useSlots();
    const { data: people } = useWatchPeople(isInviting);
    const others = people?.filter(person => group.Members.every(member => member.UserId !== person.Id));

    const run = useCallback((action: Promise<unknown>) => (
        action.then(() => refreshGroups()).catch(err => {
            console.error('[WatchTogether] change failed', err);
            onError();
        })
    ), [ onError ]);

    const onModeChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        void run(updateGroup(api!, group.Id, group.Name ?? null, e.target.value as BehindMode));
    }, [ api, group, run ]);
    const onNameSave = useCallback((name: string | null) => run(updateGroup(api!, group.Id, name, group.BehindMode)), [ api, group, run ]);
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

    const invited = group.Members.filter(member => !member.IsJoined).map(member => member.Name);

    return (
        <Stack spacing={3}>
            {isNew && (
                <Alert severity='success'>
                    {globalize.translate('WatchTogetherCreated')}
                    {invited.length > 0 && ` ${globalize.translate('WatchTogetherInvitationSent', listNames(invited))}`}
                </Alert>
            )}
            {group.Plan && <PlanCard group={group} plan={group.Plan} onChange={onPlan} />}
            {!isConnected && <MainButton group={group} item={item} isBusy={isBusy} onStart={onStart} onChooseFilm={onChooseFilm} />}
            {!isConnected && !item && (
                <Button variant='outlined' size='large' startIcon={<AddLink />} onClick={onLink} disabled={isBusy} sx={{ minHeight: 48 }}>{globalize.translate('WatchLink')}</Button>
            )}
            {/* A plan without a title has the first button itself, and no second one is needed */}
            {!group.Plan?.IsOpen && (
                <Stack direction='row' spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <Button variant='outlined' size='large' startIcon={<HowToVote />} onClick={onChoose} sx={{ flex: '1 1 auto', minHeight: 48 }}>
                        {group.SuggestionCount ? globalize.translate('ChooseCount', group.SuggestionCount) : globalize.translate('Choose')}
                    </Button>
                    {!group.Plan && (
                        <Button variant='outlined' size='large' startIcon={<Event />} onClick={onPlan} sx={{ flex: '1 1 auto', minHeight: 48 }}>{globalize.translate('Plan')}</Button>
                    )}
                </Stack>
            )}
            {/* The page of links shows it anyway */}
            {isConnected && !panel && <UpNext group={group} />}
            <Stack spacing={1.5}>
                {group.Members.map(member => ({ member, status: getStatus(member, group.IsLive, user?.Id) })).map(({ member, status }) => (
                    <Stack key={member.UserId} direction='row' spacing={1.5} sx={{ alignItems: 'center' }}>
                        <PersonDot name={member.Name} color={member.Color} isDimmed={!member.IsConnected} />
                        <Typography noWrap sx={{ flexGrow: 1 }}>
                            {member.UserId === user?.Id ? globalize.translate('WatchTogetherYou', member.Name) : member.Name}
                        </Typography>
                        <Typography variant='body2' sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
                            {status && globalize.translate(status)}
                        </Typography>
                    </Stack>
                ))}
            </Stack>

            <GroupName group={group} onSave={onNameSave} />

            {isInviting && people?.length && !others?.length ? (
                <Typography role='status' sx={{ color: 'text.secondary', textAlign: 'center' }}>{globalize.translate('WatchTogetherAllIn')}</Typography>
            ) : (
                <>
                    {isInviting && others && <PeoplePicker people={others} selected={selected} onChange={setSelected} />}
                    <Button variant='outlined' size='large' onClick={onInviteClick} disabled={isInviting && !selected.length} sx={{ minHeight: 48 }}>
                        {globalize.translate(isInviting ? 'WatchTogetherSendInvite' : 'WatchTogetherInvite')}
                    </Button>
                </>
            )}
            <Invitations groupId={group.Id} isWanted={isInvitationWanted} />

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

            <Button color='error' variant={isLeaving ? 'contained' : 'text'} size='large' onClick={onLeaveClick} sx={{ minHeight: 48, ...(isLeaving ? {} : { color: '#ff9a92' }) }}>
                {globalize.translate(isLeaving ? 'WatchTogetherLeaveSure' : 'WatchTogetherLeave')}
            </Button>
        </Stack>
    );
};

export default GroupDetails;
