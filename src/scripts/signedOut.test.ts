import { describe, expect, it, vi } from 'vitest';

vi.mock('components/playback/playbackmanager', () => ({ playbackManager: {} }));
vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));

import { isStillSaved } from './signedOut';

const save = (...servers: object[]) => JSON.stringify({ Servers: servers });

describe('isStillSaved()', () => {
    it('stays signed in when something else about the server changes', () => {
        expect(isStillSaved(save({ Id: 'home', AccessToken: 'mine', DateLastAccessed: 2 }), 'home', 'mine')).toBe(true);
        expect(isStillSaved(save({ Id: 'other', AccessToken: null }, { Id: 'home', AccessToken: 'mine' }), 'home', 'mine')).toBe(true);
    });

    it('is signed out without the token, or with that of somebody else', () => {
        expect(isStillSaved(save({ Id: 'home', AccessToken: null }), 'home', 'mine')).toBe(false);
        expect(isStillSaved(save({ Id: 'home', AccessToken: 'theirs' }), 'home', 'mine')).toBe(false);
        expect(isStillSaved(save(), 'home', 'mine')).toBe(false);
        expect(isStillSaved(null, 'home', 'mine')).toBe(false);
    });
});
