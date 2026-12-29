import { describe, expect, it } from 'vitest';

import cs from 'strings/cs.json';
import en from 'strings/en-us.json';

import { describeNotice, fillWords, getHeadline, getNoticePath, isAbout, LOCALE_KEY, NOTICE_TEXTS } from './describe';
import type { Notice, NoticeDetails, NoticeEvent, NoticeKind } from './types';

const notice = (Kind: NoticeKind, Event: NoticeEvent, details: Partial<NoticeDetails> = {}, Who = 'Anna'): Notice => ({
    Id: 1, Kind, Event, Who, Details: { Count: 1, ...details }, Date: '', IsRead: false, Tag: 'x'
});
const say = (one: Notice, strings: Record<string, string> = en) => fillWords(describeNotice(one), key => strings[key]);

describe('what a notification says', () => {
    it('names people and films', () => {
        expect(say(notice('Group', 'GroupInvited', { Title: 'Charade' }))).toBe('Anna wants to watch Charade with you');
        expect(say(notice('Group', 'GroupJoined', { Count: 1 }))).toBe('Anna joined your group with your invitation');
        expect(say(notice('Group', 'GroupJoined', { Count: 3 }))).toBe('3 people joined your group with your invitation, Anna was the last one');
        expect(say(notice('Friend', 'FriendAsked'))).toBe('Anna wants to be your friend');
        expect(say(notice('Request', 'RequestPartlyHere', { Title: 'Dark', EpisodesHere: 0, EpisodesWanted: 8 }))).toBe('Dark: 0 of 8 episodes are here');
        expect(say(notice('AdminRequest', 'RequestAsked', { Title: 'Dark', AskedBy: 'Anna, Ben' }, ''))).toBe('Anna, Ben asks for Dark');
    });

    it('puts the reason inside', () => {
        expect(say(notice('Request', 'RequestStuck', { Title: 'Dark', Problem: 'NoSpace' }))).toBe('Dark: There is no room left on the disk');
    });

    it('takes nothing in a title for a gap', () => {
        expect(say(notice('List', 'ListAdded', { Title: '{2} {0}', Place: 'Scary' }))).toBe('Anna added {2} {0} to Scary');
    });

    it('counts what belongs together', () => {
        expect(say(notice('NewEpisode', 'NewEpisodes', { Title: 'Dark', Count: 3, Season: 1, Episode: 2 }))).toBe('Dark: 3 new episodes');
        expect(say(notice('NewEpisode', 'NewEpisodes', { Title: 'Dark', Season: 1, Episode: 2 }))).toBe('Dark: season 1, episode 2 is here');
        expect(say(notice('Chat', 'ChatMessage', { Count: 4 }))).toContain('4');
        // Several people may have added them, so nobody is credited with all of it
        expect(say(notice('List', 'ListAdded', { Title: 'Dark', Place: 'Scary', Count: 2 }))).toBe('New things on Scary: 2. The last is from Anna.');
    });

    it('shows the words of a message only if they were sent', () => {
        const translate = (key: string) => (en as Record<string, string>)[key];
        expect(getHeadline(notice('Chat', 'ChatMessage'), translate)).toEqual({ title: 'Chat messages', body: 'Anna wrote to your group' });
        expect(getHeadline(notice('Chat', 'ChatMessage', { Text: 'Hi {0}' }), translate)).toEqual({ title: 'Anna wrote to your group', body: 'Hi {0}' });
    });

    it('says when, in the language of whoever reads it', () => {
        const details = { Title: 'Charade', StartsAt: new Date('2027-01-02T20:00:00').toISOString() };
        const translate = (strings: Record<string, string>, locale: string) => (key: string) => (key === LOCALE_KEY ? locale : strings[key]);
        const speak = (event: NoticeEvent, more = {}) => fillWords(describeNotice(notice('Plan', event, { ...details, ...more })), translate(en, 'en-GB'));
        expect(speak('PlanMade')).toMatch(/^Anna plans Charade, Saturday,? 2 January at 20:00\. Are you coming\?$/);
        expect(speak('PlanSoon')).toBe('Charade starts at 20:00');
        expect(speak('PlanCancelled', { Title: null })).toContain('a movie night');
        expect(fillWords(describeNotice(notice('Plan', 'PlanMade', details)), translate(cs, 'cs'))).toMatch(/^Anna plánuje: Charade, sobota 2\. ledna v 20:00\. Přijdeš\?$/);
        // Texts from before the update have no language
        expect(fillWords(describeNotice(notice('Plan', 'PlanSoon', details)), translate(en, undefined as unknown as string))).toContain('Charade starts at');
    });

    it('has words in both languages', () => {
        for (const key of NOTICE_TEXTS) {
            expect(en, key).toHaveProperty(key);
            expect(cs, key).toHaveProperty(key);
        }
    });

    it('survives something new from the server', () => {
        expect(say(notice('Group', 'Whatever' as NoticeEvent))).toBe(en.NoticeSomething);
    });
});

describe('where a notification leads', () => {
    it('opens what it is about', () => {
        expect(getNoticePath(notice('Friend', 'FriendAsked'))).toBe('/friends');
        expect(getNoticePath(notice('List', 'ListAdded', { TargetId: 'l' }))).toBe('/lists?id=l');
        expect(getNoticePath(notice('Request', 'RequestHere', { TargetId: 'f' }))).toBe('/details?id=f');
        expect(getNoticePath(notice('Request', 'RequestDeclined', { TargetId: 'f' }))).toBe('/requests');
        expect(getNoticePath(notice('NewEpisode', 'NewEpisodes', { TargetId: 'e', ParentId: 's' }))).toBe('/details?id=e');
        expect(getNoticePath(notice('NewEpisode', 'NewEpisodes', { TargetId: 'e', ParentId: 's', Count: 2 }))).toBe('/details?id=s');
        expect(getNoticePath(notice('Group', 'GroupInvited', { TargetId: 'g' }))).toBeNull();
    });

    it('knows what is seen on a page', () => {
        const added = notice('List', 'ListAdded', { TargetId: 'l' });
        expect(isAbout(added, '/lists', '?id=l')).toBe(true);
        expect(isAbout(added, '/lists', '?id=other')).toBe(false);
        expect(isAbout(added, '/lists', '')).toBe(false);
        expect(isAbout(notice('Friend', 'FriendAsked'), '/friends', '')).toBe(true);
        expect(isAbout(notice('Group', 'GroupInvited'), '/friends', '')).toBe(false);
    });
});
