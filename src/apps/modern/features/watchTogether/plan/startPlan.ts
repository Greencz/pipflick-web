import type { Api } from '@jellyfin/sdk/lib/api';

import { startPick } from '../choose/startPick';
import type { WatchGroup } from '../types';
import { watchTogether } from '../watchTogether';

/** One press begins what was planned. Without a title, the group chooses now. */
export const startPlan = async (api: Api, userId: string, group: WatchGroup) => {
    if (!group.Plan?.Pick) {
        watchTogether.openPanel(undefined, group.Id, 'choose');
        return;
    }
    await startPick(api, userId, group.Id, group.Plan.Pick);
    watchTogether.closePanel();
};
