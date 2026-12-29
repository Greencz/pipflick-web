import { describe, expect, it, vi } from 'vitest';

import type { WatchGroup } from '../types';
import { saidNo } from './saidNo';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));

const HOUR = 60 * 60 * 1000;
const START = Date.parse('2026-05-01T20:00:00Z');

const group = (id: string, answer?: boolean, hasPlan = true) => ({
    Id: id,
    Plan: hasPlan ? {
        StartsAt: new Date(START).toISOString(),
        Coming: answer === true ? [ 'me' ] : [],
        NotComing: answer === false ? [ 'me' ] : []
    } : undefined
}) as unknown as WatchGroup;

describe('who said that they can’t come', () => {
    it('is remembered when the film starts and the plan is gone', () => {
        saidNo.note([ group('a') ], 'me');
        expect(saidNo.note([ group('a', false) ], 'me')).toEqual([ 'a' ]);
        expect(saidNo.note([ group('a', false) ], 'me')).toEqual([]);
        saidNo.note([ group('a', undefined, false) ], 'me');
        expect(saidNo.has('a', START)).toBe(true);
    });

    it('counts the latest answer', () => {
        saidNo.note([ group('b', true) ], 'me');
        saidNo.note([ group('b', false) ], 'me');
        saidNo.note([ group('b', true) ], 'me');
        expect(saidNo.has('b', START)).toBe(false);
    });

    it('is only about the time of the plan', () => {
        saidNo.note([ group('c', false) ], 'me');
        expect(saidNo.has('c', START - 24 * HOUR)).toBe(false);
        expect(saidNo.has('c', START - HOUR)).toBe(true);
        expect(saidNo.has('c', START + 24 * HOUR)).toBe(false);
    });

    it('knows an answer from before this page opened, but it is not news', () => {
        expect(saidNo.note([ group('d', false) ], 'me')).toEqual([]);
        expect(saidNo.has('d', START)).toBe(true);
    });

    it('is over as soon as they come by hand', () => {
        saidNo.note([ group('e', false) ], 'me');
        saidNo.forget('e');
        saidNo.note([ group('e', false) ], 'me');
        expect(saidNo.has('e', START)).toBe(false);
    });
});
