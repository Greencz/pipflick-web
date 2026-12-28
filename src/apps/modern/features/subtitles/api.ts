import type { Api } from '@jellyfin/sdk/lib/api';

import type { SubtitleDownload, SubtitleSearch } from './types';

const request = async <T>(api: Api, method: 'GET' | 'POST', path: string) => {
    const response = await api.axiosInstance.request<T>({
        method,
        url: `${api.basePath}/Videos/${path}`,
        headers: { Authorization: api.authorizationHeader }
    });
    return response.data;
};

/** Asking all the websites can take minutes, the server answers every 20 seconds whether it is still at it. */
export const searchSubtitles = async (api: Api, sourceId: string, isFresh: boolean, isWanted: () => boolean) => {
    let search = await request<SubtitleSearch>(api, 'GET', `${sourceId}/Subtitles/Search?isFresh=${isFresh}`);
    while (search.State === 'Searching' && isWanted()) {
        search = await request<SubtitleSearch>(api, 'GET', `${sourceId}/Subtitles/Search`);
    }
    return search;
};

export const downloadSubtitles = (api: Api, sourceId: string, id: string) => (
    request<SubtitleDownload>(api, 'POST', `${sourceId}/Subtitles/Search/${encodeURIComponent(id)}`)
);
