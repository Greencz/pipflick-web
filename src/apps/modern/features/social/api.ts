import type { Api } from '@jellyfin/sdk/lib/api';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import type { MediaTitle } from '../requests/types';

import type { Person, SaveableItem, SavedList } from './types';

const FRIENDS_KEY = [ 'Social', 'Friends' ];
const LISTS_KEY = [ 'Social', 'Lists' ];

/** Long lists of ids do not fit into an address. */
const ITEMS_AT_ONCE = 50;

export const request = async <T>(api: Api, method: 'GET' | 'POST' | 'DELETE', path: string, data?: unknown) => {
    const response = await api.axiosInstance.request<T>({
        method,
        url: `${api.basePath}/${path}`,
        data,
        headers: { Authorization: api.authorizationHeader }
    });
    return response.data;
};

export const refreshFriends = async () => {
    await Promise.all([
        queryClient.invalidateQueries({ queryKey: FRIENDS_KEY }),
        // Friends are compared there
        queryClient.invalidateQueries({ queryKey: [ 'Social', 'Statistics' ] }),
        queryClient.invalidateQueries({ queryKey: [ 'WatchTogether', 'People' ] })
    ]);
};

export const refreshLists = () => queryClient.invalidateQueries({ queryKey: LISTS_KEY });

/** Everybody else on this server. The server says when to look again. */
export const usePeople = () => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...FRIENDS_KEY, user?.Id ],
        queryFn: () => request<Person[]>(api!, 'GET', 'Friends'),
        refetchInterval: 60 * 1000,
        enabled: !!api && !!user
    });
};

export const addFriend = async (api: Api, userId: string) => {
    await request<void>(api, 'POST', `Friends/${userId}`);
    await refreshFriends();
};

export const removeFriend = async (api: Api, userId: string) => {
    await request<void>(api, 'DELETE', `Friends/${userId}`);
    await refreshFriends();
};

export const getListsQuery = (api?: Api, userId?: string) => ({
    queryKey: [ ...LISTS_KEY, userId ],
    queryFn: () => request<SavedList[]>(api!, 'GET', 'Lists'),
    enabled: !!api && !!userId
});

export const useLists = () => {
    const { api, user } = useApi();
    return useQuery({ ...getListsQuery(api, user?.Id), refetchInterval: 60 * 1000 });
};

export const createList = async (api: Api, name: string, userIds: string[]) => {
    const list = await request<SavedList>(api, 'POST', 'Lists', { Name: name.trim() || null, UserIds: userIds });
    await refreshLists();
    return list;
};

export const updateList = async (api: Api, listId: string, name: string, userIds: string[]) => {
    await request<void>(api, 'POST', `Lists/${listId}`, { Name: name.trim() || null, UserIds: userIds });
    await refreshLists();
};

export const deleteList = async (api: Api, listId: string) => {
    await request<void>(api, 'DELETE', `Lists/${listId}`);
    await refreshLists();
};

export const setInList = async (api: Api, listId: string, itemId: string, isIn: boolean) => {
    await request<void>(api, isIn ? 'POST' : 'DELETE', `Lists/${listId}/Items/${itemId}`);
    await refreshLists();
};

/** Puts something on a list that is not here yet, or takes it out. */
export const setWishInList = async (api: Api, listId: string, { Kind, ExternalId }: MediaTitle, isIn: boolean) => {
    await request<void>(api, isIn ? 'POST' : 'DELETE', `Lists/${listId}/Wishes/${Kind}/${ExternalId}`);
    await refreshLists();
};

const isSame = (a: MediaTitle, b: MediaTitle) => a.Kind === b.Kind && a.ExternalId === b.ExternalId;

export const isInList = (list: SavedList, { id, wish }: SaveableItem) => (
    id ? list.ItemIds.includes(id) : !!wish && list.Wishes.some(i => isSame(i, wish))
);

export const saveToList = (api: Api, listId: string, { id, wish }: SaveableItem, isIn: boolean) => (
    id ? setInList(api, listId, id, isIn) : setWishInList(api, listId, wish!, isIn)
);

/** Films and series in the order of their ids. Those that are gone are left out. */
export const fetchItems = async (api: Api, userId: string, ids: string[]) => {
    const parts = [];
    for (let i = 0; i < ids.length; i += ITEMS_AT_ONCE) parts.push(ids.slice(i, i + ITEMS_AT_ONCE));
    const responses = await Promise.all(parts.map(part => getLibraryApi(api).getItems({ userId, ids: part, fields: [ 'PrimaryImageAspectRatio' ] })));
    const items = new Map(responses.flatMap(i => i.data.Items ?? []).map(i => [ i.Id, i ]));
    return ids.map(id => items.get(id)).filter((i): i is BaseItemDto => !!i);
};

export const useItems = (ids?: string[]) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'Social', 'Items', user?.Id, ids ],
        queryFn: () => fetchItems(api!, user!.Id!, ids!),
        // Taking something out should not make everything blink
        placeholderData: old => old,
        enabled: !!api && !!user?.Id && !!ids
    });
};

/** Whole rows of three on a phone, and of six on a wide screen. */
const SUGGESTIONS = 18;

/** Films and series nobody has to look for: some that this user has not seen, drawn by lot. */
export const useSuggestions = () => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'Social', 'Suggestions', user?.Id ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getItems({
            userId: user?.Id,
            includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ],
            sortBy: [ ItemSortBy.Random ],
            isPlayed: false,
            recursive: true,
            limit: SUGGESTIONS,
            enableTotalRecordCount: false
        }, { signal })).data.Items ?? [],
        // The same ones for a while, so that nothing jumps when somebody comes back
        staleTime: 10 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!api && !!user
    });
};
