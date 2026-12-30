/**
 * The language somebody chooses while watching is used for every film from then on. It is the same setting
 * as the one on the page for subtitles.
 */
import type { UserConfiguration } from '@jellyfin/sdk/lib/generated-client/models/user-configuration';
import type { CultureDto } from '@jellyfin/sdk/lib/generated-client/models/culture-dto';

import toast from 'components/toast/toast';
import { QUERY_KEY } from 'hooks/api/useUser';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { queryClient } from 'utils/query/queryClient';

import { toTag } from './languages';

/** What the settings call a language, for example "ces" for "cs". */
export const findLanguageCode = (cultures: CultureDto[], tag: string) => (
    cultures.find(i => i.TwoLetterISOLanguageName?.toLowerCase() === tag.toLowerCase())
    ?? cultures.find(i => toTag(i.ThreeLetterISOLanguageName) === tag)
)?.ThreeLetterISOLanguageName ?? undefined;

/** Without a language they are off, except where a film has some for foreign parts only. */
export const withLanguage = (configuration: UserConfiguration, code: string | null): UserConfiguration => {
    if (code) return { ...configuration, SubtitleLanguagePreference: code, SubtitleMode: 'Always' };
    // Whoever never wants any keeps that
    return configuration.SubtitleMode === 'None' ? configuration : { ...configuration, SubtitleMode: 'OnlyForced' };
};

let last: string | undefined;
let queue: Promise<void> = Promise.resolve();

/** The one that was chosen last on this page, which the account may not say yet. */
export const getKeptLanguage = () => last;

const save = async (tag: string | null) => {
    const apiClient = ServerConnections.currentApiClient();
    if (!apiClient) return;
    const code = tag && findLanguageCode(await apiClient.getCultures(), tag);
    // The server has no name for it, so it is only for this film
    if (tag && !code) return;
    const userId = apiClient.getCurrentUserId();
    const { Configuration: old } = await apiClient.getUser(userId);
    if (!old) return;
    const configuration = withLanguage(old, code || null);
    if (configuration.SubtitleMode === old.SubtitleMode && configuration.SubtitleLanguagePreference === old.SubtitleLanguagePreference) return;
    await apiClient.updateUserConfiguration(userId, configuration);
    await queryClient.invalidateQueries({ queryKey: [ QUERY_KEY, userId ] });
};

/** Uses a language for every film, or none. One after the other, so that the last one counts. */
export const keepLanguage = (tag: string | null) => {
    if (tag) last = tag;
    queue = queue.then(() => save(tag)).catch((err: unknown) => {
        console.error('[keptLanguage] could not save the language', err);
        toast(globalize.translate('SubtitlesLanguageNotKept'));
    });
    return queue;
};
