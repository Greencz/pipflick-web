import globalize from 'lib/globalize';

import type { DelayReason } from './types';
import type { Person } from './utils';

const REASONS: Record<DelayReason, string | null> = {
    None: null,
    Connection: 'WatchTogetherSlowConnection',
    Server: 'WatchTogetherSlowServer',
    Device: 'WatchTogetherSlowDevice',
    Ad: 'WatchTogetherPerhapsAd',
    Error: 'WatchTogetherCannotPlay',
    Blocked: 'WatchTogetherHasToTap',
    Writing: 'WatchTogetherIsWriting'
};

/** What is said differently to the person it is about. */
const ABOUT_ME: Record<string, string> = {
    WatchTogetherLoading: 'WatchTogetherMeLoading',
    WatchTogetherCannotPlay: 'WatchTogetherMeCannotPlay',
    WatchTogetherHasToTap: 'WatchTogetherMeHasToTap',
    WatchTogetherSilent: 'WatchTogetherMeSilent'
};

const say = ({ isMe }: Person, key: string) => globalize.translate(isMe && ABOUT_ME[key] || key);

/** Why somebody is late, as the end of a sentence. */
export const describeReason = (person: Person) => {
    const reason = person.isSilent ? 'WatchTogetherNoConnection' : REASONS[person.reason];
    return reason ? say(person, reason) : undefined;
};

/** What follows the name of somebody who is not where the others are. */
export const describePerson = (person: Person) => {
    if (person.isSilent) return say(person, 'WatchTogetherSilent');
    const parts = [];
    if (person.behindSeconds > 0) parts.push(globalize.translate('WatchTogetherSecondsBehind', Math.round(person.behindSeconds) || 1));
    else if (person.behindSeconds < 0) parts.push(globalize.translate('WatchTogetherSecondsAhead', Math.round(-person.behindSeconds) || 1));
    else if (person.isStalled || person.isWaitedFor) parts.push(say(person, 'WatchTogetherLoading'));

    const reason = describeReason(person);
    if (reason) parts.push(reason);
    return parts.join(', ');
};
