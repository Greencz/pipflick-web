import type { CreateUserByName } from '@jellyfin/sdk/lib/generated-client/models/create-user-by-name';

/** The same rule as on the server. */
const ALLOWED_NAME = new RegExp('^(?!\\s)[\\p{L}\\p{Mn}\\p{Nd}\\p{Pc} \\-\'._@+]+$', 'u');

export type NameProblem = 'UserNameNotAllowed' | 'UserNameTaken';

export const findNameProblem = (name: string, takenNames: string[]): NameProblem | undefined => {
    if (!ALLOWED_NAME.test(name) || name.endsWith(' ')) return 'UserNameNotAllowed';
    const upper = name.toUpperCase();
    return takenNames.some(taken => taken.toUpperCase() === upper) ? 'UserNameTaken' : undefined;
};

export interface Access {
    hasAll: boolean
    ids: string[]
}

/** The access goes in the one request that creates the person, so nobody ever exists with more than was chosen. */
export const toCreateRequest = (name: string, password: string, folders: Access, channels: Access): CreateUserByName => ({
    Name: name,
    Password: password,
    EnableAllFolders: folders.hasAll,
    EnabledFolders: folders.hasAll ? [] : folders.ids,
    EnableAllChannels: channels.hasAll,
    EnabledChannels: channels.hasAll ? [] : channels.ids
} as CreateUserByName);
