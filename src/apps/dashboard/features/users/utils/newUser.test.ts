import { describe, expect, it } from 'vitest';

import { findNameProblem, toCreateRequest } from './newUser';

describe('findNameProblem', () => {
    it.each([ 'Anna', 'Míša', 'Jan Novák', 'o\'neil', 'a.b-c_d@e+f', 'Иван', '7' ])('allows %s', name => {
        expect(findNameProblem(name, [])).toBeUndefined();
    });

    it.each([ 'Míša 🐻', '‼️', 'a/b', ' Anna', 'Anna ', '', '   ' ])('refuses "%s"', name => {
        expect(findNameProblem(name, [])).toBe('UserNameNotAllowed');
    });

    it('sees a name that is taken in any case', () => {
        expect(findNameProblem('anna', [ 'Petr', 'Anna' ])).toBe('UserNameTaken');
    });
});

describe('toCreateRequest', () => {
    const none = { hasAll: false, ids: [] };

    it('says so when nothing is chosen', () => {
        expect(toCreateRequest('Anna', '', none, none)).toEqual({
            Name: 'Anna',
            Password: '',
            EnableAllFolders: false,
            EnabledFolders: [],
            EnableAllChannels: false,
            EnabledChannels: []
        });
    });

    it('sends only what was chosen', () => {
        expect(toCreateRequest('Anna', '', { hasAll: false, ids: [ 'a' ] }, none)).toMatchObject({ EnableAllFolders: false, EnabledFolders: [ 'a' ] });
        expect(toCreateRequest('Anna', '', { hasAll: true, ids: [ 'a' ] }, none)).toMatchObject({ EnableAllFolders: true, EnabledFolders: [] });
    });
});
