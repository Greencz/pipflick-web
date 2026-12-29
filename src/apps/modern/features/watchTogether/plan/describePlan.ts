import globalize from 'lib/globalize';

import { describeTime } from './time';
import type { WatchPlan } from './types';

/** What the group will watch, as far as this user may know. */
export const getPlanTitle = (plan: WatchPlan) => {
    if (plan.Pick) return plan.Pick.Name;
    return globalize.translate(plan.IsOpen ? 'PlanOpenTitle' : 'PlanGoneTitle');
};

/** "Charade, tomorrow at 20:00" */
export const describePlan = (plan: WatchPlan, now?: Date) => globalize.translate('PlanWhatWhen', getPlanTitle(plan), describeTime(plan.StartsAt, now));

/** What a user said, or nothing yet. */
export const getMyAnswer = (plan: WatchPlan, userId?: string) => {
    if (plan.Coming.includes(userId ?? '')) return true;
    return plan.NotComing.includes(userId ?? '') ? false : undefined;
};
