/* eslint-disable sonarjs/no-clear-text-protocols, sonarjs/code-eval -- addresses at home, and one that must be refused */
import { describe, expect, it, vi } from 'vitest';

import type { AppCheck, AppFolder, AppHealth, ConnectedApps, SetupStep } from './types';
import { canGetSomething, formatSize, getFolderText, getKeyPage, getNeighbour, getPossibleStep, getStanding, getStateText, getSteps, hasNoLibrary, pickChoices, pickLanguages } from './utils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, ...args: unknown[]) => [ key, ...args ].join('|'), getCurrentLocale: () => 'en-us' } }));

const on = { Url: 'http://nas:1', HasApiKey: true };
const off = { Url: '', HasApiKey: false };
const apps = (...set: string[]): ConnectedApps => ({ Radarr: set.includes('Radarr') ? on : off, Sonarr: set.includes('Sonarr') ? on : off, Bazarr: set.includes('Bazarr') ? on : off, SetupStep: 'Start' });
const check = (some: Partial<AppCheck> = {}): AppCheck => ({ State: 'Connected', Problems: [], ...some });
const folder = (some: Partial<AppFolder> = {}): AppFolder => ({ Source: 'Radarr', Folder: '/movies', Match: 'Proven', SharedCount: 0, TotalCount: 0, LibraryFolders: [], ...some });
const health = (some: Partial<AppHealth> = {}): AppHealth => ({ Kind: 'Radarr', Check: check(), Folders: [], ...some });

describe('the way through the setup', () => {
    it('asks for all three and skips the details of what is not connected', () => {
        expect(getSteps(apps())).toEqual([ 'Start', 'Radarr', 'Sonarr', 'Bazarr', 'Result' ]);
        expect(getSteps(apps('Radarr', 'Sonarr', 'Bazarr'))).toHaveLength(11);
        // Alone it has nothing to compare its folders with
        expect(getSteps(apps('Bazarr'))).toEqual([ 'Start', 'Radarr', 'Sonarr', 'Bazarr', 'BazarrLanguage', 'Result' ]);
    });

    it('goes back the way it came', () => {
        for (const all of [ apps(), apps('Radarr'), apps('Sonarr', 'Bazarr') ]) {
            const seen: SetupStep[] = [];
            for (let step: SetupStep | undefined = 'Start'; step; step = getNeighbour(step, all, 1)) seen.push(step);
            expect(seen).toEqual(getSteps(all));
            expect(getNeighbour(seen[3], all, -1)).toBe(seen[2]);
        }
        expect(getNeighbour('Start', apps(), -1)).toBeUndefined();
    });

    it('goes on where it was left, or next to it', () => {
        expect(getPossibleStep('SonarrFolder', apps('Sonarr'))).toBe('SonarrFolder');
        expect(getPossibleStep('SonarrFolder', apps())).toBe('Sonarr');
        expect(getPossibleStep('BazarrFolder', apps('Bazarr'))).toBe('BazarrLanguage');
        expect(getPossibleStep('SonarrQuality', apps('Sonarr'))).toBe('Quality');
        expect(getPossibleStep('Quality', apps('Bazarr'))).toBe('Radarr');
        expect(getPossibleStep('Proof', apps())).toBe('Result');
        expect(getPossibleStep('Done', apps('Radarr'))).toBe('Start');
        expect(getPossibleStep(null, apps())).toBe('Start');
    });
});

describe('choices', () => {
    const arr = check({ QualityProfiles: [ { Id: 1, Name: 'Any' }, { Id: 4, Name: 'HD-1080p' } ], RootFolders: [ '/a', '/b/' ] });

    it('are sensible without anybody choosing', () => {
        expect(pickChoices(on, arr, 'en')).toMatchObject({ QualityProfileId: 4, RootFolder: '/a' });
    });

    it('stay as they were, unless they are gone', () => {
        expect(pickChoices({ ...on, QualityProfileId: 1, RootFolder: '/b' }, arr, 'en')).toMatchObject({ QualityProfileId: 1, RootFolder: '/b/' });
        expect(pickChoices({ ...on, QualityProfileId: 9, RootFolder: '/c' }, arr, 'en')).toMatchObject({ QualityProfileId: 4, RootFolder: '/a' });
    });

    it('prefer subtitles in the language of whoever looks', () => {
        const profiles = [ { Id: 1, Name: 'x', Languages: [ 'en' ] }, { Id: 2, Name: 'y', Languages: [ 'en', 'cs' ] } ];
        expect(pickLanguages(profiles, 'cs')).toBe(2);
        expect(pickLanguages(profiles, 'de')).toBe(1);
        expect(pickLanguages([], 'cs')).toBeUndefined();
    });
});

describe('what is said', () => {
    it('names the app that answers instead', () => {
        expect(getStateText('Radarr', { State: 'WrongApp', FoundApp: 'Sonarr' })).toBe('ConnectedAppsStateOtherApp|Radarr|Sonarr|7878');
        expect(getStateText('Bazarr', { State: 'WrongApp' })).toBe('ConnectedAppsStateWrongApp|Bazarr|6767|bazarr');
    });

    it('only calls a folder proven with a file to show for it', () => {
        expect(getFolderText('Radarr', folder({ SharedFile: 'a.mkv', SharedFileBytes: 244638228 }))).toBe('ConnectedAppsFolderProven|a.mkv|245 MB');
        expect(getFolderText('Radarr', folder({ Match: 'Unproven', HasSameFreeSpace: false }))).toBe('ConnectedAppsFolderUnprovenOther');
        expect(getFolderText('Bazarr', folder({ Match: 'Different' }))).toBe('ConnectedAppsBazarrFolderNotSeen|Radarr');
    });

    it('sums it up', () => {
        expect(getStanding(health())).toBe('Works');
        expect(getStanding(health({ Folders: [ folder({ Match: 'NotSeen' }) ] }))).toBe('Unfinished');
        expect(getStanding(health({ Check: check({ Problems: [ 'NoIndexer' ] }) }))).toBe('Unfinished');
        expect(getStanding(health({ Check: check({ State: 'WrongKey' }) }))).toBe('Broken');
        expect(getStanding(health({ Check: check({ State: 'NotSet' }) }))).toBe('Off');
        expect(canGetSomething(health({ Check: check({ Problems: [ 'DownloadsNotVisible' ] }) }))).toBe(true);
        expect(canGetSomething(health({ Check: check({ Problems: [ 'NoDownloader' ] }) }))).toBe(false);
        expect(canGetSomething()).toBe(false);
    });

    it('writes sizes short', () => {
        expect([ 5, 1500, 16310137, 4.2e9 ].map(formatSize)).toEqual([ '5 B', '1.5 kB', '16 MB', '4.2 GB' ]);
    });
});

describe('the page with the key', () => {
    it.each([
        [ 'nas:7878', 'http://nas:7878/settings/general' ],
        [ 'https://home.example/radarr/', 'https://home.example/radarr/settings/general' ],
        [ 'http://nas:7878/settings/general', 'http://nas:7878/settings/general' ],
        [ '', undefined ],
        [ 'javascript://x', undefined ]
    ])('%s', (typed, page) => expect(getKeyPage(typed)).toBe(page));
});
/* eslint-enable sonarjs/no-clear-text-protocols, sonarjs/code-eval */

describe('a title to try', () => {
    it('has nowhere to go without a library', () => {
        expect(hasNoLibrary(health({ Folders: [ folder({ Match: 'NoLibrary' }) ] }))).toBe(true);
        expect(hasNoLibrary(health({ Folders: [ folder({ Match: 'NoLibrary' }), folder() ] }))).toBe(false);
        expect(hasNoLibrary(health())).toBe(false);
        expect(hasNoLibrary()).toBe(false);
    });
});
