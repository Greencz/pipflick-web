import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import cs from 'strings/cs.json';
import en from 'strings/en-us.json';

import { describeNotice, fillWords, getHeadline, getNoticePath, getPictureId, isAbout, LOCALE_KEY, NOTICE_TEXTS } from './describe';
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
        expect(getHeadline(notice('Chat', 'ChatMessage'), translate)).toEqual({ title: 'Anna', body: 'Wrote to your group' });
        expect(getHeadline(notice('Chat', 'ChatMessage', { Text: 'Hi {0}' }), translate)).toEqual({ title: 'Anna', body: 'Hi {0}' });
    });

    describe('about a moment', () => {
        beforeEach(() => {
            vi.useFakeTimers({ now: new Date('2026-12-30T21:00:00') });
        });
        afterEach(() => {
            vi.useRealTimers();
        });

        const translate = (strings: Record<string, string>, locale: string) => (key: string) => (key === LOCALE_KEY ? locale : strings[key]);
        const plan = (event: NoticeEvent, startsAt: string, more = {}) => notice('Plan', event, { Title: 'Charade', StartsAt: new Date(startsAt).toISOString(), ...more });
        const speak = (one: Notice) => fillWords(describeNotice(one), translate(en, 'en-GB'));

        it('says when, in the language of whoever reads it', () => {
            expect(speak(plan('PlanMade', '2027-01-20T20:00:00'))).toMatch(/^Anna plans Charade, Wednesday,? 20 January at 20:00\. Are you coming\?$/);
            expect(speak(plan('PlanMade', '2027-01-02T20:00:00'))).toBe('Anna plans Charade, Saturday at 20:00. Are you coming?');
            expect(speak(plan('PlanMade', '2026-12-30T21:32:00'))).toBe('Anna plans Charade, today at 21:32. Are you coming?');
            // The last Monday, and not the next one
            expect(speak(plan('PlanMade', '2026-12-28T20:00:00'))).toMatch(/28 December at 20:00/);
            expect(speak(plan('PlanSoon', '2027-01-02T20:00:00'))).toBe('Charade starts at 20:00');
            expect(speak(plan('PlanCancelled', '2027-01-02T20:00:00', { Title: null }))).toContain('a movie night');
            expect(fillWords(describeNotice(plan('PlanMade', '2027-01-20T20:00:00')), translate(cs, 'cs'))).toBe('Anna plánuje: Charade, středa 20. ledna v 20:00. Přijdeš?');
        });

        it('says the most important first on a phone', () => {
            const head = (one: Notice, strings: Record<string, string> = en, locale = 'en-GB') => getHeadline(one, translate(strings, locale));
            expect(head(plan('PlanMade', '2026-12-30T21:32:00'))).toEqual({ title: 'Anna plans Charade', body: 'Today at 21:32. Are you coming?' });
            expect(head(plan('PlanChanged', '2026-12-30T21:32:00', { Title: null }))).toEqual({ title: 'Anna changed the plan', body: 'A movie night, today at 21:32. Are you coming?' });
            expect(head(plan('PlanMade', '2026-12-30T21:32:00'), cs, 'cs')).toEqual({ title: 'Anna plánuje: Charade', body: 'Dnes v 21:32. Přijdeš?' });
            expect(head(notice('Request', 'RequestHere', { Title: 'eXistenZ' }))).toEqual({ title: 'eXistenZ', body: 'It’s here now' });
            expect(head(notice('Request', 'RequestStuck', { Title: 'Dark', Problem: 'NoSpace' }))).toEqual({ title: 'Dark', body: 'There is no room left on the disk' });
            expect(head(notice('Request', 'RequestQualityChanged', { Title: 'Dark', Quality: 'Hd', AskedBy: 'Ben' })).body).toBe('Now comes in HD. Ben, who waits for it too, chose that');
        });

        it('makes do with texts from before an update', () => {
            // What the service worker says for a text it does not have
            const old = (key: string) => (key === 'NoticePlanMade' || key === 'NoticeKindPlan' ? en[key] : en.NoticeSomething);
            expect(getHeadline(plan('PlanMade', '2026-12-30T21:32:00'), old)).toEqual({ title: 'What you plan to watch', body: expect.stringMatching(/^Anna plans Charade, Wednesday.* Are you coming\?$/) });
        });
    });

    it('has the same gaps in the short form, which has two lines', () => {
        const getGaps = (text: string) => [ ...new Set(text.match(/\{\d\}/g)) ].sort((a, b) => a.localeCompare(b));
        for (const strings of [ en, cs ] as Record<string, string>[]) {
            for (const key of NOTICE_TEXTS.filter(i => i.endsWith('Short'))) {
                expect(strings[key].split('\n'), key).toHaveLength(2);
                expect(getGaps(strings[key]), key).toEqual(getGaps(strings[key.slice(0, -'Short'.length)]));
            }
        }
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

    it('shows the poster of what it is about', () => {
        expect(getPictureId(notice('Plan', 'PlanMade', { TargetId: 'group', PictureId: 'film' }))).toBe('film');
        expect(getPictureId(notice('Group', 'GroupInvited', { TargetId: 'group' }))).toBeNull();
        expect(getPictureId(notice('NewEpisode', 'NewEpisodes', { TargetId: 'e', ParentId: 's' }))).toBe('s');
        expect(getPictureId(notice('Request', 'RequestHere', { TargetId: 'f' }))).toBe('f');
        expect(getPictureId(notice('Request', 'RequestStuck', { TargetId: 'f' }))).toBeNull();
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
