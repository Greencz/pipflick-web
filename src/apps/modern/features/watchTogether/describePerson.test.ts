import { describe, expect, it, vi } from 'vitest';

import { describePerson } from './describePerson';
import type { Person } from './utils';

vi.mock('lib/globalize', async () => {
    const { default: texts } = await import('strings/en-us.json');
    return { default: { translate: (key: keyof typeof texts, ...args: unknown[]) => args.reduce<string>((text, arg, i) => text.replace(`{${i}}`, `${arg}`), texts[key]) } };
});

const person = (values: Partial<Person>): Person => ({
    key: 'k', userId: 'u', isMe: false, name: 'Anna', color: 0, behindSeconds: 0, progress: 0, isStalled: false, isSilent: false, isWaitedFor: false, reason: 'None', ...values
});

describe('describePerson', () => {
    it('speaks to me and about the others', () => {
        const stuck = { isStalled: true, reason: 'Error' } as const;
        expect(`Anna ${describePerson(person(stuck))}`).toBe('Anna is loading, it doesn\'t play there');
        expect(`You ${describePerson(person({ ...stuck, isMe: true }))}`).toBe('You are loading, it doesn\'t play here');
        expect(`You ${describePerson(person({ isMe: true, isStalled: true, reason: 'Blocked' }))}`).toMatch(/^You are loading, still have to tap/);
    });

    it('says how far away somebody is', () => {
        expect(describePerson(person({ behindSeconds: 3.4, reason: 'Connection' }))).toBe('3 s behind, slow connection');
        expect(describePerson(person({ behindSeconds: -2 }))).toBe('2 s ahead');
        expect(describePerson(person({ isSilent: true, behindSeconds: 9, reason: 'Ad' }))).toBe('lost the connection');
    });
});
