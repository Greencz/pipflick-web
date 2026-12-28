export interface TrackEvent {
    StartPositionTicks: number;
    EndPositionTicks: number;
    Text?: string;
}

/**
 * Finds the subtitle lines to show at a moment, and when that changes next.
 * Two people talking at once are two lines at the same time.
 */
export function getActiveCues(events: TrackEvent[], ticks: number) {
    const active: TrackEvent[] = [];
    let nextChange = Infinity;

    for (const event of events) {
        if (event.StartPositionTicks > ticks) {
            nextChange = Math.min(nextChange, event.StartPositionTicks);
        } else if (event.EndPositionTicks > ticks) {
            active.push(event);
            nextChange = Math.min(nextChange, event.EndPositionTicks);
        }
    }

    return { active, nextChange };
}
