import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { queryClient } from 'utils/query/queryClient';

import { getKeptLanguage } from './keptLanguage';
import { getLanguageOptions, sortLanguages, type SubtitleLanguage } from './languages';
import type { SubtitleDownload, SubtitleLanguages, SubtitleSearch } from './types';

const request = async <T>(api: Api, method: 'GET' | 'POST', path: string) => {
    const response = await api.axiosInstance.request<T>({
        method,
        url: `${api.basePath}/${path}`,
        headers: { Authorization: api.authorizationHeader }
    });
    return response.data;
};

/** Asking all the websites can take minutes, the server answers every 20 seconds whether it is still at it. */
export const searchSubtitles = async (api: Api, sourceId: string, isFresh: boolean, isWanted: () => boolean, language?: string) => {
    const only = language ? `language=${encodeURIComponent(language)}&` : '';
    const path = `Videos/${sourceId}/Subtitles/Search?${only}isFresh=`;
    let search = await request<SubtitleSearch>(api, 'GET', path + isFresh);
    while (search.State === 'Searching' && isWanted()) {
        search = await request<SubtitleSearch>(api, 'GET', `${path}false`);
    }
    return search;
};

export const downloadSubtitles = (api: Api, sourceId: string, id: string) => (
    request<SubtitleDownload>(api, 'POST', `Videos/${sourceId}/Subtitles/Search/${encodeURIComponent(id)}`)
);

export const SUBTITLE_LANGUAGES_KEY = [ 'SubtitleLanguages' ];

const getLanguagesQuery = (api: Api, userId: string, locale = globalize.getCurrentLocale() || 'en') => ({
    queryKey: [ ...SUBTITLE_LANGUAGES_KEY, api.basePath, userId, locale ],
    queryFn: () => request<SubtitleLanguages>(api, 'GET', `Subtitles/Languages?language=${encodeURIComponent(locale)}`),
    // Bazarr may answer again, or be connected, a moment later
    staleTime: ({ state }: { state: { data?: SubtitleLanguages } }) => (state.data?.State === 'Done' ? 5 : 1) * 60 * 1000
});

/** Whether the server has something to find subtitles with. For pages that are not React. */
export const canFindSubtitles = async (api: Api, userId: string) => (
    (await queryClient.fetchQuery(getLanguagesQuery(api, userId))).State !== 'NotConnected'
);

// eslint-disable-next-line compat/compat
const getBrowserLanguages = () => navigator.languages ?? [ navigator.language ];

const NOTHING: SubtitleLanguage[] = [];

/**
 * Every language subtitles can be found in, named for the reader. First those this person probably wants:
 * their subtitles, their sound, the app and the browser.
 */
export const useSubtitleLanguages = () => {
    const { api, user } = useApi();
    const { data, isPending, isError, refetch } = useQuery({
        ...getLanguagesQuery(api!, user?.Id ?? ''),
        enabled: !!api && !!user
    });
    const locale = globalize.getCurrentLocale() || 'en';
    const { SubtitleLanguagePreference: subtitles, AudioLanguagePreference: sound } = user?.Configuration ?? {};
    const kept = getKeptLanguage();
    const preferred = useMemo(() => (
        [ kept, ...(subtitles ?? '').split(','), ...(sound ?? '').split(','), locale, ...getBrowserLanguages() ]
    ), [ kept, locale, sound, subtitles ]);
    const known = data?.Languages ?? NOTHING;
    const languages = useMemo(() => sortLanguages(getLanguageOptions(known, locale), preferred), [ known, locale, preferred ]);

    return { languages, known, preferred, state: isError ? 'Failed' as const : data?.State, isLoading: isPending, refetch };
};
