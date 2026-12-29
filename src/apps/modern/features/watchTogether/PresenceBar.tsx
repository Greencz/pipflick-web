import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import React, { type FC, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { pluginManager } from 'components/pluginManager';
import { PluginType } from 'constants/pluginType';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useWatchGroups } from './api';
import { describePerson, describeReason } from './describePerson';
import { usePause } from './pause';
import PersonDot from './PersonDot';
import { presence } from './presence';
import type { WatchGroupMember } from './types';
import { useWatchTogether } from './useWatchTogether';
import { getMemberColor, getPeople, getScaleSeconds, listNames, type Person } from './utils';

/** Further behind than this, there is a button to skip to the others. */
const JUMP_SECONDS = 3;

export const jumpToGroup = () => {
    pluginManager.firstOfType(PluginType.SyncPlay)?.instance?.Manager.getPlaybackCore().jumpToGroup();
};

/** Not in the film yet. The group plays on without them. */
const isWriting = (person: Person) => person.reason === 'Writing';

/** The last seconds before the group's position, large enough to see who is where. */
const Strip: FC<{ people: Person[] }> = ({ people }) => {
    const scale = getScaleSeconds(Math.max(...people.map(person => person.behindSeconds)));
    return (
        <Stack direction='row' spacing={1} dir='ltr' aria-hidden sx={{ alignItems: 'center', height: 24, fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.75)' }}>
            <span>{globalize.translate('WatchTogetherScale', scale)}</span>
            <Box sx={{ position: 'relative', flexGrow: 1, height: 24, mr: '12px !important' }}>
                <Box sx={{ position: 'absolute', top: 11, right: 0, left: 0, height: 2, borderRadius: 1, bgcolor: 'rgba(255, 255, 255, 0.35)' }} />
                {people.map((person, i) => {
                    const isTogether = person.behindSeconds <= 0;
                    // People at the same place stand next to each other, the first one at the very end
                    const place = isTogether ? people.slice(i + 1).filter(other => other.behindSeconds <= 0).length : 0;
                    return (
                        <Box
                            key={person.key}
                            sx={{
                                position: 'absolute',
                                top: 1,
                                right: isTogether ? place * 17 - 11 : `calc(${Math.min(person.behindSeconds / scale, 1) * 100}% - 11px)`,
                                display: 'flex',
                                borderRadius: '50%',
                                boxShadow: person.isMe ? '0 0 0 2px #fff' : '0 0 0 1.5px rgba(0, 0, 0, 0.7)',
                                transition: 'right 0.5s linear',
                                '@media (prefers-reduced-motion: reduce)': { transition: 'none' }
                            }}
                        >
                            <PersonDot name={person.name} color={person.color} size={22} isDimmed={person.isSilent} />
                        </Box>
                    );
                })}
            </Box>
        </Stack>
    );
};

/** Whoever comes later does not learn who it was. */
const describePause = (pausedBy?: WatchGroupMember) => (
    pausedBy ? globalize.translate('WatchTogetherPaused', pausedBy.Name) : globalize.translate('WatchTogetherIsPaused')
);

/** Who is where, above the time bar. */
export const PresenceRow: FC<{ people: Person[], pausedBy?: WatchGroupMember, isPaused?: boolean, onJump: () => void }> = ({ people, pausedBy, isPaused, onJump }) => {
    const late = people.filter(person => person.isStalled || person.isWaitedFor || person.isSilent || isWriting(person) || person.behindSeconds !== 0);
    const me = people.find(person => person.isMe);
    return (
        <Box data-watch-together='presence' sx={{ mx: 1, mb: 0.5 }}>
            <Stack direction='row' sx={{ flexWrap: 'wrap', alignItems: 'center', columnGap: 2, minHeight: 24, fontSize: '0.9rem' }}>
                {(pausedBy || isPaused) && <span>{describePause(pausedBy)}</span>}
                {late.length === 0 && !pausedBy && !isPaused && <Box component='span' sx={{ color: 'rgba(255, 255, 255, 0.8)' }}>{globalize.translate('WatchTogetherAllTogether')}</Box>}
                {late.map(person => (
                    <Box component='span' key={person.key} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                        <Box component='span' aria-hidden sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: getMemberColor(person.color) }} />
                        <span><b>{person.isMe ? globalize.translate('WatchTogetherMe') : person.name}</b> {describePerson(person)}</span>
                    </Box>
                ))}
                {me && me.behindSeconds > JUMP_SECONDS && (
                    <Button size='small' variant='contained' onClick={onJump} sx={{ minHeight: 40, textTransform: 'none' }}>{globalize.translate('WatchTogetherJump')}</Button>
                )}
            </Stack>
            <Strip people={people.filter(person => !isWriting(person))} />
        </Box>
    );
};

/** The devices of the group this one is watching with. */
export const useGroupPeople = () => {
    const { user } = useApi();
    const { connectedId } = useWatchTogether();
    const { data: groups } = useWatchGroups();
    const statuses = useSyncExternalStore(presence.subscribe, presence.getPeople);
    const isStanding = useSyncExternalStore(presence.subscribe, presence.getIsStanding);
    const group = user ? groups?.find(i => i.Id === connectedId) : undefined;
    const pause = usePause();
    // Whoever paused knows it
    const pausedBy = pause.userId && pause.userId !== user?.Id ? group?.Members.find(i => i.UserId === pause.userId) : undefined;
    return { group, people: group ? getPeople(statuses, group, isStanding, user?.Id) : [], pausedBy, isPaused: !!pausedBy || !!pause.isOlder, isNewPause: pause.isNew };
};

/** Says who holds up the group, and why. */
export const WaitingText: FC<{ people: Person[] }> = ({ people }) => {
    const others = people.filter(person => !person.isMe);
    const first = others[0] ?? people[0];
    const reason = first && describeReason(first);
    const text = others.length ?
        globalize.translate('WatchTogetherWaitingFor', listNames(others.map(person => person.name))) :
        globalize.translate('WatchTogetherOthersWait');
    return <span>{text}{reason && <Box component='span' sx={{ color: 'rgba(255, 255, 255, 0.75)' }}>, {reason}</Box>}</span>;
};

/** Long enough to read, and then the row above the time bar still says it. */
const WRITING_SHOWN = 8000;

/** Whoever is still writing, as long as that is news. */
const useNewWriters = (people: Person[]) => {
    const writers = people.filter(person => !person.isMe && isWriting(person));
    const ids = writers.map(person => person.userId).join();
    const [ seenIds, setSeenIds ] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => setSeenIds(ids), ids ? WRITING_SHOWN : 0);
        return () => clearTimeout(timer);
    }, [ ids ]);
    return ids === seenIds ? [] : writers;
};

/** Finds an element of the legacy player page, which appears some time after this component. */
export const useElement = (selector: string) => {
    const [ element, setElement ] = useState<Element | null>(null);
    useEffect(() => {
        const look = () => setElement(document.querySelector(`#videoOsdPage:not(.hide) ${selector}`));
        look();
        const timer = setInterval(look, 500);
        return () => clearInterval(timer);
    }, [ selector ]);
    return element;
};

/** Shows everybody's place in the film while watching together. */
const PresenceBar: FC = () => {
    const { group, people, pausedBy, isPaused, isNewPause } = useGroupPeople();
    const bar = useElement('.watchTogetherBar');
    const markers = useElement('.watchTogetherMarkers');
    const onJump = useCallback(jumpToGroup, []);

    const holdingUp = people.length < 2 ? [] : people.filter(person => person.isWaitedFor || (person.isStalled && group?.BehindMode === 'PauseEveryone'));
    const isWaiting = holdingUp.length > 0;
    const newWriters = useNewWriters(people);
    const isPauseNews = isPaused && isNewPause && people.length > 1;
    const hasLine = isWaiting || isPauseNews || newWriters.length > 0;
    // An invitation goes below what is said about the film
    useEffect(() => {
        const { style } = document.documentElement;
        if (hasLine) style.setProperty('--pf-waiting', '52px');
        return () => {
            style.removeProperty('--pf-waiting');
        };
    }, [ hasLine ]);

    if (!group || people.length < 2) return null;

    return (
        <>
            {bar && createPortal(<PresenceRow people={people} pausedBy={pausedBy} isPaused={isPaused} onJump={onJump} />, bar)}
            {markers && createPortal(people.filter(person => !person.isMe && !person.isUnheard && !isWriting(person)).map(person => (
                <Box
                    key={person.key}
                    sx={{ position: 'absolute', top: -5, left: `${person.progress * 100}%`, width: 4, height: 10, ml: '-2px', borderRadius: 1, bgcolor: getMemberColor(person.color) }}
                />
            )), markers)}
            {hasLine && (
                <Box
                    role='status'
                    sx={{
                        position: 'fixed',
                        top: 'calc(64px + env(safe-area-inset-top))',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        zIndex: 1100,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.25,
                        width: 'max-content',
                        maxWidth: 'calc(100vw - 24px)',
                        px: 2,
                        py: 1,
                        borderRadius: 6,
                        bgcolor: 'rgba(20, 22, 28, 0.9)',
                        color: '#fff'
                    }}
                >
                    {isWaiting && (
                        <>
                            {holdingUp.slice(0, 3).map(person => <PersonDot key={person.key} name={person.name} color={person.color} size={26} />)}
                            <WaitingText people={holdingUp} />
                        </>
                    )}
                    {!isWaiting && !isPauseNews && newWriters.slice(0, 1).map(person => (
                        <React.Fragment key={person.key}>
                            <PersonDot name={person.name} color={person.color} size={26} />
                            <span>{person.name} {describePerson(person)}</span>
                        </React.Fragment>
                    ))}
                    {!isWaiting && isPauseNews && (
                        <>
                            {pausedBy && <PersonDot name={pausedBy.Name} color={pausedBy.Color} size={26} />}
                            <span>{describePause(pausedBy)}</span>
                        </>
                    )}
                </Box>
            )}
        </>
    );
};

export default PresenceBar;
