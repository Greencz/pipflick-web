import type { Api } from '@jellyfin/sdk/lib/api';

import { refreshGroups, request } from '../api';
import { toPickRequest } from '../choose/api';
import type { NewPick } from '../choose/types';

export type PlanProblem = 'BadTime' | 'NotForEverybody' | 'Failed';

/** Why the server did not take it. */
export const getPlanProblem = (err: unknown): PlanProblem => {
    const status = (err as { response?: { status?: number } }).response?.status;
    if (status === 400) return 'BadTime';
    return status === 422 ? 'NotForEverybody' : 'Failed';
};

/** Without a title, the group chooses until then. */
export const setPlan = async (api: Api, groupId: string, startsAt: Date, pick?: NewPick) => {
    await request<void>(api, 'POST', `Groups/${groupId}/Plan`, { StartsAt: startsAt.toISOString(), Pick: pick && toPickRequest(pick) });
    await refreshGroups();
};

export const cancelPlan = async (api: Api, groupId: string) => {
    await request<void>(api, 'DELETE', `Groups/${groupId}/Plan`);
    await refreshGroups();
};

export const answerPlan = async (api: Api, groupId: string, isComing: boolean) => {
    await request<void>(api, 'POST', `Groups/${groupId}/Plan/Answer`, { IsComing: isComing });
    await refreshGroups();
};
