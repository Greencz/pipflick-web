import type { WatchGroup } from '../types';
import { getMyAnswer } from './describePlan';

const HOUR = 60 * 60 * 1000;
/** The group can begin this much before the hour, and the server still takes it for what was planned. */
const EARLY = 6 * HOUR;
/** The server forgets a plan this long after its hour. */
const LATE = 3 * HOUR;

/**
 * Groups this user can't watch with when they planned to. What they start then asks here before it opens.
 * The server forgets the answers together with the plan, which is just when the film starts.
 */
class SaidNo {
    private readonly answers = new Map<string, boolean | undefined>();
    private readonly startsAt = new Map<string, number>();

    /** Returns the groups this user said no to since the last look. */
    note(groups: WatchGroup[], userId?: string) {
        const changed: string[] = [];
        for (const { Id: id, Plan: plan } of groups) {
            const answer = plan ? getMyAnswer(plan, userId) : undefined;
            const isKnown = this.answers.has(id);
            const isNew = answer !== this.answers.get(id);
            this.answers.set(id, answer);
            if (!plan || (isKnown && !isNew)) continue;
            if (answer === false) {
                this.startsAt.set(id, Date.parse(plan.StartsAt));
                if (isKnown) changed.push(id);
            } else {
                this.startsAt.delete(id);
            }
        }
        return changed;
    }

    /** They came all the same. */
    forget(groupId: string) {
        this.startsAt.delete(groupId);
    }

    /** Whether what this group starts now is what they can't come to. */
    has(groupId: string, now = Date.now()) {
        const startsAt = this.startsAt.get(groupId);
        return startsAt !== undefined && now >= startsAt - EARLY && now <= startsAt + LATE;
    }
}

export const saidNo = new SaidNo();
