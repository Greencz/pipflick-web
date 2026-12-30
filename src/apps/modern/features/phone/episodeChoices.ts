import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

/** Enough for an evening or a journey. */
const NEXT = 3;

export interface EpisodeChoice {
    key: 'next' | 'unseen' | 'all'
    episodes: BaseItemDto[]
    /** In bytes, 0 when the server does not know. */
    size: number
}

const getSize = (episodes: BaseItemDto[]) => episodes.reduce((sum, i) => sum + (i.MediaSources?.[0]?.Size ?? 0), 0);

/**
 * What somebody can take along. Two choices that would be the same are one, and what is on the phone is not counted.
 * @param episodes in their order
 * @param taken the ids of those that are on the phone, or on their way
 */
export const getEpisodeChoices = (episodes: BaseItemDto[], taken: string[]): EpisodeChoice[] => {
    const all = episodes.filter(i => i.CanDownload && !taken.includes(i.Id!));
    const unseen = all.filter(i => !i.UserData?.Played);
    const choices = [
        { key: 'next' as const, episodes: unseen.slice(0, NEXT) },
        { key: 'unseen' as const, episodes: unseen },
        { key: 'all' as const, episodes: all }
    ];
    return choices
        .filter((choice, index) => choice.episodes.length && choice.episodes.length !== choices[index + 1]?.episodes.length)
        .map(choice => ({ ...choice, size: getSize(choice.episodes) }));
};
