import type { Api } from '@jellyfin/sdk/lib/api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { request } from '../social/api';

import type { Period, Statistics } from './types';

const STATISTICS_KEY = [ 'Social', 'Statistics' ];
const HIDDEN_KEY = [ ...STATISTICS_KEY, 'Hidden' ];

export const useStatistics = (period: Period) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...STATISTICS_KEY, user?.Id, period ],
        queryFn: () => request<Statistics>(api!, 'GET', `Statistics?period=${period}&utcOffsetMinutes=${-new Date().getTimezoneOffset()}`),
        placeholderData: old => old,
        // What was watched since the last look is what people come for
        refetchOnMount: 'always',
        enabled: !!api && !!user
    });
};

/** Keeps the menus of films up to date about what is hidden. */
export const useHiddenTitles = () => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ ...HIDDEN_KEY, user?.Id ],
        queryFn: () => request<string[]>(api!, 'GET', 'Statistics/Hidden'),
        staleTime: Infinity,
        enabled: !!api && !!user
    });
};

/** Whether friends can see that this user watched a film or series, as far as is known. */
export const isTitleHidden = (itemId: string, userId?: string) => !!queryClient.getQueryData<string[]>([ ...HIDDEN_KEY, userId ])?.includes(itemId);

export const setTitleHidden = async (api: Api, itemId: string, isHidden: boolean) => {
    await request<void>(api, isHidden ? 'POST' : 'DELETE', `Statistics/Hidden/${itemId}`);
    await queryClient.invalidateQueries({ queryKey: STATISTICS_KEY });
};
