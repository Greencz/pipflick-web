import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { RecommendationType } from '@jellyfin/sdk/lib/generated-client/models/recommendation-type';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import type { ApiClient } from 'jellyfin-apiclient';

import { getMovieRecommendationsQuery } from 'apps/modern/features/libraries/hooks/api/useMovieRecommendations';
import cardBuilder from 'components/cardbuilder/cardBuilder';
import { getPortraitShape } from 'components/cardbuilder/utils/shape';
import globalize from 'lib/globalize';
import ServerConnections from 'lib/jellyfin-apiclient/ServerConnections';
import { queryClient } from 'utils/query/queryClient';

import type { SectionContainerElement, SectionOptions } from './section';

const ROWS = 2;

/** Films like the ones watched last, one row for each. The rows stay hidden while there are none. */
export function loadBecauseYouWatched(elem: HTMLElement, apiClient: ApiClient, user: UserDto, { enableOverflow }: SectionOptions) {
    const getRecommendations = async () => {
        const recommendations = await queryClient.fetchQuery(getMovieRecommendationsQuery(
            ServerConnections.getApi(apiClient.serverId()),
            { userId: user.Id, categoryLimit: 6, itemLimit: 16, fields: [ ItemFields.PrimaryImageAspectRatio ] }
        ));
        return recommendations.filter(i => i.RecommendationType === RecommendationType.SimilarToRecentlyPlayed && i.Items?.length);
    };

    for (let row = 0; row < ROWS; row++) {
        const section = document.createElement('div');
        section.className = 'verticalSection hide';
        section.innerHTML = '<div class="sectionTitleContainer sectionTitleContainer-cards padded-left"><h2 class="sectionTitle sectionTitle-cards"></h2></div>'
            + '<div is="emby-scroller" class="padded-top-focusscale padded-bottom-focusscale" data-centerfocus="true">'
            + '<div is="emby-itemscontainer" class="itemsContainer scrollSlider focuscontainer-x"></div></div>';
        elem.appendChild(section);

        const itemsContainer: SectionContainerElement | null = section.querySelector('.itemsContainer');
        if (!itemsContainer) continue;
        itemsContainer.fetchData = async () => {
            const recommendation = (await getRecommendations())[row];
            section.querySelector('h2')!.textContent = globalize.translate('RecommendationBecauseYouWatched', recommendation?.BaselineItemName ?? '');
            return recommendation?.Items ?? [];
        };
        itemsContainer.getItemsHtml = (items: BaseItemDto[]) => cardBuilder.getCardsHtml({
            items,
            shape: getPortraitShape(enableOverflow),
            context: 'home',
            centerText: true,
            overlayPlayButton: true,
            showTitle: true,
            showYear: true,
            lines: 2
        });
        itemsContainer.parentContainer = section;
    }
}
