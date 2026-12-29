import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getBehindSeconds, getOwnPosition, isWaitingForJump, leaveOutCommonLead, PresenceTracker, projectPosition, type StatusReport } from './presence';

describe('getBehindSeconds', () => {
    it('counts small differences as together', () => {
        expect(getBehindSeconds(10000, 9500)).toBe(0);
        expect(getBehindSeconds(10000, 7000)).toBe(3);
        expect(getBehindSeconds(10000, 12000)).toBe(-2);
    });
});

describe('isWaitingForJump', () => {
    it('waits until the player has left the old place', () => {
        expect(isWaitingForJump(33000, null)).toBe(false);
        expect(isWaitingForJump(33400, 33000)).toBe(true);
        expect(isWaitingForJump(181000, 33000)).toBe(false);
        expect(isWaitingForJump(5000, 33000)).toBe(false);
    });
});

describe('projectPosition', () => {
    it('moves on only while the picture moves', () => {
        const status = { PositionTicks: 50000000, IsPlaying: true, IsStalled: false };
        expect(projectPosition(status, 1500)).toBe(6500);
        expect(projectPosition({ ...status, IsStalled: true }, 1500)).toBe(5000);
        expect(projectPosition({ ...status, IsPlaying: false }, 1500)).toBe(5000);
        expect(projectPosition(status, -300)).toBe(5000);
    });
});

describe('leaveOutCommonLead', () => {
    const lead = (...seconds: number[]) => leaveOutCommonLead(seconds.map(behindSeconds => ({ behindSeconds }))).map(person => person.behindSeconds);

    it('says nobody is ahead when everybody is', () => {
        expect(lead(-1, -1.2, -0.9)).toEqual([ 0, 0, 0 ]);
        expect(lead(-1, -5)).toEqual([ 0, -4 ]);
    });

    it('leaves real differences alone', () => {
        expect(lead(0, -2)).toEqual([ 0, -2 ]);
        expect(lead(2, 3)).toEqual([ 2, 3 ]);
        expect(lead(-2)).toEqual([ -2 ]);
    });
});

describe('getOwnPosition', () => {
    it('does not say 0:00 while a link is still starting', () => {
        expect(getOwnPosition({ positionMs: 67000 }, 0)).toBe(67000);
    });

    it('believes the player of a film', () => {
        expect(getOwnPosition({}, 5000)).toBe(5000);
        expect(getOwnPosition(undefined, 5000)).toBe(5000);
    });
});

describe('PresenceTracker', () => {
    const picture = { durationMs: 3600000, isPlaying: true, isStill: false, hasEnded: false, bufferedSeconds: 30 };
    const ask = vi.fn();
    let tracker: PresenceTracker;
    let isOnline: boolean;
    let lastCommand: { Command: string };
    let start: number;

    /** How far Anna is behind. */
    let lag = 0;
    const hear = (userId: string, key: string) => {
        const position = Date.now() - start - (userId === 'Anna' ? lag : 0);
        tracker.receive({ Key: key, UserId: userId, PositionTicks: position * 10000, When: new Date().toISOString(), IsPlaying: true, IsStalled: false, Reason: 'None' });
    };
    /** Lets time pass, while these people are heard every two seconds. */
    const pass = (seconds: number, ...others: string[]) => {
        for (let i = 0; i < seconds; i += 2) {
            if (isOnline) for (const name of others) hear(name, name);
            vi.advanceTimersByTime(2000);
        }
    };
    const getSilent = () => tracker.getPeople().filter(person => person.isSilent).map(person => person.isMe ? 'me' : person.userId);

    beforeEach(() => {
        vi.useFakeTimers();
        ask.mockClear();
        start = Date.now();
        isOnline = true;
        lastCommand = { Command: 'Unpause' };
        Object.assign(picture, { isPlaying: true, isStill: false });
        tracker = new PresenceTracker();
        const position = () => picture.isPlaying ? Date.now() - start : 0;
        tracker.start({
            getPlaybackCore: () => ({ getGroupPosition: position, lastCommand }),
            getPlayerWrapper: () => ({ currentTime: position, getPicture: () => picture }),
            getTimeSyncCore: () => ({ localDateToRemote: date => date, remoteDateToLocal: date => date })
        }, (report: StatusReport) => {
            if (isOnline) hear('me', report.Key);
        }, ask);
    });

    afterEach(() => {
        tracker.stop();
        vi.useRealTimers();
    });

    it('says who lost the connection, for as long as the server may wait', () => {
        pass(6, 'Anna', 'Ben');
        expect(getSilent()).toEqual([]);
        pass(10, 'Anna');
        expect(getSilent()).toEqual([ 'Ben' ]);
        pass(30, 'Anna');
        expect(getSilent()).toEqual([ 'Ben' ]);
        tracker.keepOnly([ 'me', 'Anna' ]);
        pass(2, 'Anna');
        expect(tracker.getPeople()).toHaveLength(2);
    });

    it('blames nobody else when this device lost it', () => {
        pass(6, 'Anna', 'Ben');
        isOnline = false;
        for (let i = 0; i < 40; i++) {
            vi.advanceTimersByTime(500);
            expect(getSilent().filter(name => name !== 'me')).toEqual([]);
        }
        expect(getSilent()).toEqual([ 'me' ]);
    });

    it('does not mention a small difference that is gone in a moment', () => {
        const getBehind = () => tracker.getPeople().map(person => Math.round(person.behindSeconds));
        pass(6, 'Anna');
        // The group is said to be further by a second, as after a pause, until the others are heard again
        start -= 1000;
        const said: number[] = [];
        for (let i = 0; i < 3; i++) {
            vi.advanceTimersByTime(500);
            said.push(...getBehind());
        }
        expect(said.every(seconds => seconds === 0)).toBe(true);
        start += 1000;
        pass(4, 'Anna');
        // Somebody who stays behind is mentioned, and somebody far behind at once
        lag = 1500;
        pass(6, 'Anna');
        expect(getBehind()).toContain(2);
        lag = 0;
        pass(4, 'Anna');
        lag = 20000;
        hear('Anna', 'Anna');
        vi.advanceTimersByTime(500);
        expect(getBehind()).toContain(20);
        lag = 0;
    });

    it('asks for whom the group waits only while the picture stands', () => {
        pass(6, 'Anna');
        expect(ask).not.toHaveBeenCalled();
        picture.isPlaying = false;
        pass(4, 'Anna');
        expect(tracker.getIsStanding()).toBe(true);
        expect(ask).toHaveBeenCalled();
        // Somebody paused it and went away
        pass(60, 'Anna');
        ask.mockClear();
        pass(20, 'Anna');
        expect(ask).not.toHaveBeenCalled();
        // Another jump, another question
        lastCommand = { Command: 'Seek' };
        pass(4, 'Anna');
        expect(ask).toHaveBeenCalled();
        picture.isPlaying = true;
        pass(2, 'Anna');
        expect(tracker.getIsStanding()).toBe(false);
    });
});
