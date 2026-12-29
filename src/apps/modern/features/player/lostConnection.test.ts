import { beforeEach, describe, expect, it } from 'vitest';

import { LostConnection } from './lostConnection';

describe('LostConnection', () => {
    let connection: LostConnection;
    beforeEach(() => {
        connection = new LostConnection();
    });

    /** Looks until it wants to ask, like the page does twice a second. */
    const askAt = (from: number) => {
        for (let now = from; now < from + 10000; now += 500) {
            if (connection.look(true, now)) return now;
        }
    };

    it('leaves a film that only loads for a moment alone', () => {
        expect(connection.look(true, 0)).toBe(false);
        expect(connection.look(true, 500)).toBe(false);
        expect(connection.look(false, 1000)).toBe(false);
        expect(connection.look(true, 1500)).toBe(false);
    });

    it('says nothing while the server answers', () => {
        expect(askAt(0)).toBe(1000);
        connection.note(true);
        expect(connection.isLost).toBe(false);
    });

    it('is lost without an answer, until the film goes on', () => {
        askAt(0);
        connection.note(false);
        expect(connection.isLost).toBe(true);
        connection.look(true, 1500);
        expect(connection.isLost).toBe(true);
        connection.look(false, 2000);
        expect(connection.isLost).toBe(false);
    });

    it('does not ask again before there is an answer, and not all the time', () => {
        askAt(0);
        expect(connection.look(true, 9000)).toBe(false);
        connection.note(false);
        expect(askAt(9500)).toBe(9500);
        connection.note(false);
        expect(askAt(10000)).toBe(11500);
    });

    it('stays for the moment the film needs, but not when something else is wrong', () => {
        askAt(0);
        connection.note(false);
        askAt(1500);
        connection.note(true);
        expect(connection.isLost).toBe(true);
        askAt(3500);
        connection.note(true);
        askAt(5500);
        connection.note(true);
        expect(connection.isLost).toBe(false);
    });

    it('ignores an answer that comes after the film went on', () => {
        askAt(0);
        connection.look(false, 1500);
        connection.note(false);
        expect(connection.isLost).toBe(false);
    });
});
