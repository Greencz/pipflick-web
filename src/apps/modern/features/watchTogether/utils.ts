import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';

import { describePlan } from './plan/describePlan';
import type { Presence, WatchGroup, WatchItem, WatchMessage } from './types';

/** One colour per person, used for the dot, the time bar and the chat. */
export const MEMBER_COLORS = [
    '#ffb054', '#5cc8ff', '#ff6b8b', '#7ee081', '#c59bff', '#ffe066', '#4fd1c5', '#ff8f5c'
];

export const getMemberColor = (color: number) => MEMBER_COLORS[color % MEMBER_COLORS.length];

export const listNames = (names: string[]) => {
    if (names.length < 2) return names[0] ?? '';
    return `${names.slice(0, -1).join(', ')} ${globalize.translate('WatchTogetherAnd')} ${names[names.length - 1]}`;
};

/** What a group is called without a name of its own: the names of the others in it. */
export const getDefaultName = (group: WatchGroup, userId?: string) => {
    const others = group.Members.filter(member => member.UserId !== userId).map(member => member.Name);
    return others.length ? listNames(others) : globalize.translate('WatchTogetherJustYou');
};

/** The group's own name, or the names of the others in it. */
export const getGroupName = (group: WatchGroup, userId?: string) => group.Name || getDefaultName(group, userId);

/** The joined group with exactly these people, if there is one. The server keeps only one of them. */
export const findGroupOf = (groups: WatchGroup[], userIds: string[], userId?: string) => (
    userIds.length ? groups.find(group => {
        const others = group.Members.filter(member => member.UserId !== userId);
        return others.length === userIds.length && others.every(member => userIds.includes(member.UserId));
    }) : undefined
);

/** Who is watching with the group right now, except this user. */
export const getWatchingNames = (group: WatchGroup, userId?: string) => (
    group.Members.filter(member => member.IsConnected && member.UserId !== userId).map(member => member.Name)
);

/** Whether somebody else is watching with it right now. */
export const isOthersLive = (group: WatchGroup, userId?: string) => group.IsLive && getWatchingNames(group, userId).length > 0;

/** Whether to show an invitation by itself: something is going on, or it is new. An old one waits in the window and in the bell. */
export const isInvitationCurrent = (group: WatchGroup, userId?: string) => (
    !!group.IsNewInvitation || !!group.Plan || getWatchingNames(group, userId).length > 0
);

/** "Anna is watching Charade", "Next: Charade, tomorrow at 20:00" or "Charade, stopped at 1:20". */
export const describeGroup = (group: WatchGroup, userId?: string) => {
    const watching = getWatchingNames(group, userId);
    const isWatching = !!group.ItemName && group.IsLive && watching.length > 0;
    if (group.Plan && !isWatching) return globalize.translate('PlanNext', describePlan(group.Plan));
    if (!group.ItemName) return globalize.translate('WatchTogetherNoFilm');
    if (isWatching) {
        return globalize.translate(watching.length > 1 ? 'WatchTogetherAreWatching' : 'WatchTogetherIsWatching', listNames(watching), group.ItemName);
    }
    return globalize.translate('WatchTogetherStoppedAt', group.ItemName, datetime.getDisplayRunningTime(group.PositionTicks));
};

/** What the button of a group does: start this film, join the others, or go on. Nothing without a film. */
export const getStartLabel = (group: WatchGroup, item?: WatchItem, userId?: string) => {
    if (item) return 'WatchTogetherStart';
    if (!group.ItemId) return undefined;
    return isOthersLive(group, userId) ? 'WatchTogetherJoin' : 'WatchTogetherContinue';
};

/** Groups that others started to watch with since the last look. */
export const findNewlyLive = (before: WatchGroup[] | undefined, now: WatchGroup[], userId?: string) => {
    if (!before) return [];
    return now.filter(group => {
        if (!group.IsJoined || !group.IsLive || !getWatchingNames(group, userId).length) return false;
        const old = before.find(i => i.Id === group.Id);
        return !old || !old.IsLive || old.ItemId !== group.ItemId || !getWatchingNames(old, userId).length;
    });
};

/** How many seconds the close-up of the time bar covers, so that everybody fits on it. */
export const getScaleSeconds = (behindSeconds: number) => (
    [ 10, 30, 60, 300, 1800 ].find(scale => behindSeconds <= scale) ?? Math.ceil(behindSeconds)
);

/** Both lists in the order they were written, without doubles. */
export const mergeMessages = (a: WatchMessage[], b: WatchMessage[]) => {
    const known = new Set(a.map(message => message.Id));
    const added = b.filter(message => !known.has(message.Id));
    return added.length ? [ ...a, ...added ].sort((x, y) => x.Id - y.Id) : a;
};

/** Somebody in the film, with the name and the colour the group knows. */
export interface Person extends Presence {
    name: string
    color: number
    /** The group stands still for this one. */
    isWaitedFor: boolean
    /** It never said where it is, or not since it came back. */
    isUnheard?: boolean
}

/**
 * Everybody who is in the film. The server says for whom it waits, which is out of date as soon as the picture moves.
 */
export const getPeople = (statuses: Presence[], group: WatchGroup, isStanding: boolean, myId?: string): Person[] => {
    // Without a connection, the last answer of the server says nothing
    const isUpToDate = isStanding && !statuses.some(status => status.isMe && status.isSilent);
    const people = statuses.flatMap(status => {
        const member = group.Members.find(i => i.UserId === status.userId);
        if (!member || (!member.IsConnected && !status.isMe)) return [];
        const others = statuses.filter(i => i.userId === status.userId && i.key !== status.key);
        return [ {
            ...status,
            name: others.length && status.deviceName ? `${member.Name} (${status.deviceName})` : member.Name,
            color: member.Color,
            isWaitedFor: isUpToDate && !status.isMe && !!member.IsWaitedFor && (!others.length || status.isSilent || status.isStalled)
        } ];
    });
    if (!isUpToDate || !people.length) return people;

    const unheard = group.Members.filter(member => (
        member.IsWaitedFor && member.IsConnected && member.UserId !== myId && !statuses.some(i => i.userId === member.UserId)
    ));
    return people.concat(unheard.map(member => ({
        key: member.UserId,
        userId: member.UserId,
        isMe: false,
        behindSeconds: 0,
        progress: 0,
        isStalled: false,
        isSilent: false,
        reason: 'None' as const,
        name: member.Name,
        color: member.Color,
        isWaitedFor: true,
        isUnheard: true
    })));
};
