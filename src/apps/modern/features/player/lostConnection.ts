/** A film that stands still for less than this only loads. */
const STUCK_AFTER = 1000;
const ASK_EVERY = 2000;
/** The film needs a moment to go on once the server is back. */
const ANSWERS_UNTIL_BACK = 3;

/** Knows whether the film stands still because the server is out of reach. */
export class LostConnection {
    isLost = false;
    private stuckSince?: number;
    private askedAt = -Infinity;
    private isAsking = false;
    private answers = 0;

    /**
     * Looks at the film.
     * @param isStuck Whether it should run and does not.
     * @returns Whether to ask the server now.
     */
    look(isStuck: boolean, now: number) {
        if (!isStuck) {
            this.stuckSince = undefined;
            this.isLost = false;
            this.answers = 0;
            return false;
        }
        this.stuckSince ??= now;
        if (this.isAsking || now - this.stuckSince < STUCK_AFTER || now - this.askedAt < ASK_EVERY) return false;
        this.askedAt = now;
        this.isAsking = true;
        return true;
    }

    /** The server answered, or it did not. */
    note(hasAnswered: boolean) {
        this.isAsking = false;
        // It plays again in the meantime
        if (this.stuckSince === undefined) return;
        this.answers = hasAnswered ? this.answers + 1 : 0;
        if (!hasAnswered) this.isLost = true;
        else if (this.answers >= ANSWERS_UNTIL_BACK) this.isLost = false;
    }
}
