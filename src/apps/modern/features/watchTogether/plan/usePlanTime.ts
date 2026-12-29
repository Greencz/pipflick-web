import { useEffect, useState } from 'react';

import type { WatchGroup } from '../types';
import { isOthersLive } from '../utils';
import { getMyAnswer } from './describePlan';
import { isTime } from './time';
import type { WatchPlan } from './types';

const TICK = 10 * 1000;

/** Draws again every few seconds, so that a button appears without anybody touching the page. */
const useTick = (isWanted: boolean) => {
    const [ , setTick ] = useState(0);
    useEffect(() => {
        if (!isWanted) return;
        const timer = setInterval(() => setTick(i => i + 1), TICK);
        return () => clearInterval(timer);
    }, [ isWanted ]);
};

/** Whether it is time to begin. */
export const usePlanTime = (plan?: WatchPlan | null) => {
    useTick(!!plan);
    return !!plan && isTime(plan.StartsAt);
};

/** Whether the time of the plan is still to come, also while it is near enough to begin. */
export const useIsAhead = (plan?: WatchPlan | null) => {
    useTick(!!plan);
    return !!plan && new Date(plan.StartsAt).getTime() > Date.now();
};

/** Groups that meet now and did not begin yet. Whoever said no is left alone. */
export const getStarting = (groups: WatchGroup[], userId?: string, now?: number) => groups.filter(group => (
    group.IsJoined && !!group.Plan && isTime(group.Plan.StartsAt, now) && getMyAnswer(group.Plan, userId) !== false && !isOthersLive(group, userId)
));

export const useStarting = (groups: WatchGroup[] | undefined, userId?: string) => {
    useTick(!!groups?.some(group => group.Plan));
    return getStarting(groups ?? [], userId);
};
