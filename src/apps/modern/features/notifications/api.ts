import type { Api } from '@jellyfin/sdk/lib/api';
import { type InfiniteData, useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { request } from '../social/api';

import { isOnHere } from './here';
import type { Notice, Notices, NoticeSettings, PushDevices } from './types';

const NOTICES_KEY = [ 'Notifications', 'List' ];
const SETTINGS_KEY = [ 'Notifications', 'Settings' ];
const DEVICES_KEY = [ 'Notifications', 'Devices' ];

export const refreshNotices = () => queryClient.invalidateQueries({ queryKey: NOTICES_KEY });

/** The latest first, a page at a time. The server says when there is something new. */
export const useNotices = () => {
    const { api, user } = useApi();
    return useInfiniteQuery({
        queryKey: [ ...NOTICES_KEY, user?.Id ],
        queryFn: ({ pageParam }) => request<Notices>(api!, 'GET', pageParam ? `Notifications?beforeId=${pageParam}` : 'Notifications'),
        initialPageParam: 0,
        getNextPageParam: ({ HasMore, Items }) => HasMore ? Items[Items.length - 1]?.Id : undefined,
        // Read on another device, or missed while this one was asleep
        refetchInterval: 60 * 1000,
        refetchOnWindowFocus: 'always',
        enabled: !!api && !!user
    });
};

export const getUnreadCount = (data?: InfiniteData<Notices> | null) => data?.pages[0]?.UnreadCount ?? 0;

export const fetchNotice = (api: Api, id: number) => request<Notice>(api, 'GET', `Notifications/${id}`);

/** Without ids, all of them. */
export const markRead = async (api: Api, ids?: number[]) => {
    await request<void>(api, 'POST', 'Notifications/Read', { Ids: ids });
    await refreshNotices();
};

/** Tells the server that it was on the screen here, so that no phone has to buzz for it. */
export const markShown = (api: Api, ids: number[]) => request<void>(api, 'POST', 'Notifications/Shown', { Ids: ids });

export const fetchNoticeSettings = (api: Api) => request<NoticeSettings>(api, 'GET', 'Notifications/Settings');

export const useNoticeSettings = () => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...SETTINGS_KEY, user?.Id ],
        queryFn: () => fetchNoticeSettings(api!),
        staleTime: 0,
        enabled: !!api && !!user
    });
};

/** Shows the change at once, and what the server has if it did not work. */
export const saveNoticeSettings = async (api: Api, userId: string, settings: NoticeSettings) => {
    const key = [ ...SETTINGS_KEY, userId ];
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData(key, settings);
    try {
        await request<void>(api, 'POST', 'Notifications/Settings', settings);
    } finally {
        await queryClient.invalidateQueries({ queryKey: key });
    }
};

export const fetchDevices = (api: Api) => request<PushDevices>(api, 'GET', 'Notifications/Devices');

export const refreshDevices = () => queryClient.invalidateQueries({ queryKey: DEVICES_KEY });

/** Where this user gets messages while PipFlick is closed. */
export const useDevices = () => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...DEVICES_KEY, user?.Id ],
        queryFn: async () => {
            const [ devices, isOn ] = await Promise.all([ fetchDevices(api!), isOnHere(user!.Id!) ]);
            return { ...devices, Devices: devices.Devices.map(i => ({ ...i, IsThis: i.IsThis && isOn })) };
        },
        staleTime: 0,
        enabled: !!api && !!user
    });
};

export interface DeviceRegistration {
    Endpoint: string
    PublicKey: string
    Secret: string
    TimeZone?: string
    /** Fails with 404 if somebody removed this device from the list. */
    OnlyIfKnown: boolean
}

export const registerDevice = (api: Api, registration: DeviceRegistration) => request<void>(api, 'POST', 'Notifications/Devices', registration);

export const removeDevice = (api: Api, id: string) => request<void>(api, 'DELETE', `Notifications/Devices/${id}`);

export const sendTest = (api: Api, id: string) => request<void>(api, 'POST', `Notifications/Devices/${id}/Test`);
