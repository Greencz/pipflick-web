import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

/** Whether somebody typed the name of a film and not an address, perhaps one with a mistake in it. */
export const isName = (text: string) => {
    const words = text.trim();
    if (!words || words.includes('://')) return false;
    return /\s/.test(words) || !(/^www\./i.test(words) || /\.[a-z]{2,}(?:[/?]|$)/i.test(words));
};

/** Without accents, spaces and signs, which nobody types the same way. */
const tidy = (name?: string | null) => (name ?? '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s!-/:-@[-`{-~–—‘’“”„…]+/g, '');

/** The one that is meant: the only one there is, or the only one that is called exactly that. */
export const findMeant = <T extends Pick<BaseItemDto, 'Name'>>(items: T[], name: string): T | undefined => {
    if (items.length === 1) return items[0];
    const same = items.filter(item => tidy(item.Name) === tidy(name));
    return same.length === 1 ? same[0] : undefined;
};
