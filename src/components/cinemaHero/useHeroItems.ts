import type { Api } from '@jellyfin/sdk/lib/api';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { getHeroItems, MAX_HERO_ITEMS } from './heroItems';

const fetchHeroItems = async (api: Api, userId: string, signal: AbortSignal) => {
    const common = {
        userId,
        fields: [ ItemFields.Overview, ItemFields.Genres ],
        enableImageTypes: [ ImageType.Backdrop, ImageType.Logo ],
        imageTypeLimit: 1,
        enableTotalRecordCount: false
    };
    const libraryApi = getLibraryApi(api);
    const [ resume, latest ] = await Promise.all([
        libraryApi.getResumeItems({
            ...common,
            limit: MAX_HERO_ITEMS,
            mediaTypes: [ MediaType.Video ]
        }, { signal }),
        libraryApi.getItems({
            ...common,
            limit: MAX_HERO_ITEMS * 2,
            recursive: true,
            includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ],
            imageTypes: [ ImageType.Backdrop ],
            sortBy: [ ItemSortBy.DateCreated ],
            sortOrder: [ SortOrder.Descending ]
        }, { signal })
    ]);

    return getHeroItems(resume.data.Items, latest.data.Items);
};

export const useHeroItems = () => {
    const { api, user } = useApi();
    const userId = user?.Id;

    return useQuery({
        queryKey: [ 'User', userId, 'HeroItems' ],
        queryFn: ({ signal }) => fetchHeroItems(api!, userId!, signal),
        enabled: !!api && !!userId,
        // Playback started elsewhere should show up when the user comes back to the home screen
        refetchOnMount: 'always'
    });
};
