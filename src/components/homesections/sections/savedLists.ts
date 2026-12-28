import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import type { ApiClient } from 'jellyfin-apiclient';

import { fetchItems, getListsQuery } from 'apps/modern/features/social/api';
import { getListName } from 'apps/modern/features/social/utils';
import cardBuilder from 'components/cardbuilder/cardBuilder';
import { getPortraitShape } from 'components/cardbuilder/utils/shape';
import ServerConnections from 'lib/jellyfin-apiclient/ServerConnections';
import { queryClient } from 'utils/query/queryClient';

import type { SectionContainerElement, SectionOptions } from './section';

const ROWS = 3;
const ITEMS = 20;

/** The lists that were filled last, one row for each. The rows stay hidden while there are none. */
export function loadSavedLists(elem: HTMLElement, apiClient: ApiClient, user: UserDto, { enableOverflow }: SectionOptions) {
    const api = ServerConnections.getApi(apiClient.serverId());
    const userId = user.Id;
    if (!api || !userId) return;

    for (let row = 0; row < ROWS; row++) {
        const section = document.createElement('div');
        section.className = 'verticalSection hide';
        section.innerHTML = '<div class="sectionTitleContainer sectionTitleContainer-cards padded-left"><a is="emby-linkbutton" class="more button-flat button-flat-mini sectionTitleTextButton">'
            + '<h2 class="sectionTitle sectionTitle-cards"></h2><span class="material-icons chevron_right" aria-hidden="true"></span></a></div>'
            + '<div is="emby-scroller" class="padded-top-focusscale padded-bottom-focusscale" data-centerfocus="true">'
            + '<div is="emby-itemscontainer" class="itemsContainer scrollSlider focuscontainer-x"></div></div>';
        elem.appendChild(section);

        const itemsContainer: SectionContainerElement | null = section.querySelector('.itemsContainer');
        if (!itemsContainer) continue;
        itemsContainer.fetchData = async () => {
            const lists = await queryClient.fetchQuery(getListsQuery(api, userId));
            const list = lists.filter(i => i.ItemIds.length)[row];
            if (!list) return [];
            const link = section.querySelector('a')!;
            section.querySelector('h2')!.textContent = getListName(list, userId);
            link.href = `#/lists?id=${list.Id}`;
            return fetchItems(api, userId, list.ItemIds.slice(0, ITEMS));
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
