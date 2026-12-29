/** With this much of the film ahead, nothing has to happen yet. */
const ENOUGH_AHEAD = 30;
/** So close to the end it is not worth it any more. */
const NEARLY_OVER = 20;
/** The film stands still for this many looks. */
const STILL_LOOKS = 5;
/** It comes in piece by piece, so the most there was in this many looks is compared with the ones after them. */
const TREND_LOOKS = 6;
/** That much less of it is loaded by then, in seconds. */
const SHRUNK_BY = 2;
/** Every try measures the connection, which takes some of it. */
const TRY_EVERY = 60000;
/** Measuring for a sharper picture must not make the film stand still. */
const SPARE_AHEAD = 12;
/** How long it stays smaller at first. Every time it takes longer, or the picture would change all the time. */
const SMALLER_FOR = 60000;
const SMALLER_FOR_AT_MOST = 600000;

export interface FilmLook {
    /** Where the film is, in seconds. */
    time: number
    /** How many seconds after that are loaded. */
    ahead: number
    /** How many seconds there are until the end. */
    left: number
    /** Whether it should run. */
    isOn: boolean
}

/** What to try, if anything. */
export type Wish = 'smaller' | 'sharper' | undefined;

/** Notices that the film comes in slower than it plays, best before it stands still, and when that may be over. */
export class SlowLine {
    private looks: FilmLook[] = [];
    private triedAt = -Infinity;
    private sharperAt = Infinity;
    private smallerFor = SMALLER_FOR;

    /**
     * Looks at the film, once a second.
     * @returns What to try now.
     */
    look(film: FilmLook | undefined, now: number): Wish {
        if (film?.isOn && film.ahead >= SPARE_AHEAD && film.left >= NEARLY_OVER && now >= this.sharperAt) {
            this.waitForSharper(now);
            this.looks = [];
            return 'sharper';
        }
        const last = this.looks.at(-1);
        // Somebody jumped, and what is loaded there says nothing yet
        const hasJumped = !!film && !!last && Math.abs(film.time - last.time) > 3;
        if (!film?.isOn || film.left < NEARLY_OVER || film.ahead >= ENOUGH_AHEAD || hasJumped) {
            this.looks = [];
            return;
        }
        this.looks = [ ...this.looks, film ].slice(-2 * TREND_LOOKS);
        if (now - this.triedAt < TRY_EVERY || !(this.isStill(film) || this.isRunningOut())) return;
        this.triedAt = now;
        this.looks = [];
        return 'smaller';
    }

    /** The picture is smaller now. After a while it is worth a look whether it still has to be. */
    noteSmaller(now: number) {
        this.waitForSharper(now);
    }

    private waitForSharper(now: number) {
        this.sharperAt = now + this.smallerFor;
        this.smallerFor = Math.min(this.smallerFor * 2, SMALLER_FOR_AT_MOST);
    }

    private isStill({ time }: FilmLook) {
        return this.looks.at(-1 - STILL_LOOKS)?.time === time;
    }

    private isRunningOut() {
        if (this.looks.length < 2 * TREND_LOOKS) return false;
        const most = this.looks.map(i => i.ahead);
        return Math.max(...most.slice(0, TREND_LOOKS)) - Math.max(...most.slice(TREND_LOOKS)) >= SHRUNK_BY;
    }
}
