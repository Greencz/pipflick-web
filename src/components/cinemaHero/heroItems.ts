import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

export const MAX_HERO_ITEMS = 6;
export const MAX_RESUME_ITEMS = 3;

const hasPicture = (item: BaseItemDto) => (
    !!item.BackdropImageTags?.length || !!item.ParentBackdropImageTags?.length
);

/** Episodes stand for their series, so one series never fills several slides. */
const getTitleId = (item: BaseItemDto) => item.SeriesId || item.Id;

/**
 * Picks what the big picture shows: what the user was watching first, then the newest titles.
 * Items without a wide picture are skipped, and each film or series appears once.
 */
export const getHeroItems = (resumeItems: BaseItemDto[] = [], newItems: BaseItemDto[] = []) => {
    const seen = new Set<string>();
    const take = (items: BaseItemDto[], limit: number) => {
        const taken: BaseItemDto[] = [];
        for (const item of items) {
            const id = getTitleId(item);
            if (taken.length >= limit) break;
            if (!id || seen.has(id) || !hasPicture(item)) continue;
            seen.add(id);
            taken.push(item);
        }
        return taken;
    };

    const resume = take(resumeItems, MAX_RESUME_ITEMS);
    return [ ...resume, ...take(newItems, MAX_HERO_ITEMS - resume.length) ];
};
