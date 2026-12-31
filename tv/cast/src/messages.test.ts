import { describe, expect, it, vi } from 'vitest';

import { obey, readMessage } from './messages';
import type { Player } from './player';

const message = {
    command: 'PlayNow', options: { items: [ { Id: 'a' } ] }, serverAddress: 'http://films.example:8096/', accessToken: 'k', userId: 'u', receiverName: 'Living room'
};

describe('messages of phones and computers', () => {
    it('are read as text and as an object', () => {
        const access = { address: 'http://films.example:8096', token: 'k', userId: 'u', device: 'Living room' };
        expect(readMessage(message)?.access).toEqual(access);
        expect(readMessage(JSON.stringify(message))?.access).toEqual(access);
    });

    it('are left out when they are not from PipFlick or Jellyfin', () => {
        for (const wrong of [
            undefined, 'no json', '{}', 'null',
            { ...message, command: undefined }, { ...message, accessToken: '' },
            { ...message, serverAddress: 'file:///etc' }, { ...message, serverAddress: 'https://a"b' }, { ...message, serverAddress: undefined }
        ]) expect(readMessage(wrong)).toBeUndefined();
    });

    const say = (command: string, options = {}) => {
        const calls: unknown[][] = [];
        const player = new Proxy({}, { get: (_, name) => (...args: unknown[]) => calls.push([ name, ...args ]) }) as Player;
        const setMuted = vi.fn();
        const isKnown = obey(player, { ...readMessage(message)!, command, options }, setMuted);
        return { calls, isKnown, setMuted };
    };

    it('do what they say', () => {
        expect(say('PlayNow', { items: [ { Id: 'a' }, {} ], startPositionTicks: 5 }).calls).toEqual([ [ 'play', { items: [ { Id: 'a' } ], startPositionTicks: 5 } ] ]);
        expect(say('Seek', { position: 0 }).calls).toEqual([ [ 'seek', 0 ] ]);
        expect(say('SetSubtitleStreamIndex').calls).toEqual([ [ 'setSubtitles', -1 ] ]);
        expect(say('ToggleMute').setMuted).toHaveBeenCalledWith();
        expect(say('Mute').setMuted).toHaveBeenCalledWith(true);
    });

    it('do nothing without what they need', () => {
        for (const command of [ 'PlayNow', 'PlayNext', 'Shuffle', 'Seek', 'SetAudioStreamIndex', 'DisplayContent' ]) {
            expect(say(command)).toMatchObject({ calls: [], isKnown: true });
        }
    });

    it('may be newer than this page', () => {
        expect(say('SomethingNew').isKnown).toBe(false);
        expect(say('toString').isKnown).toBe(false);
    });
});
