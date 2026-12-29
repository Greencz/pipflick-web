import type { Location } from 'history';

import type { RouterHistory } from 'components/router/routerHistory';

const PREFIX = 'panel-';
/** A button that closes a panel often opens another page as well, which has to go first. */
const CLOSE_DELAY = 50;
/** A panel that is still open this long after the page behind it changed belongs to the new page. */
const MOVE_DELAY = 1000;
/** The browser says nothing when there is nowhere to go back to. */
const BACK_TIMEOUT = 500;

const getIds = (location: Location): string[] => (location.state as { dialogs?: string[] } | null)?.dialogs ?? [];
const getTop = (location: Location) => {
    const top = getIds(location).at(-1);
    return top?.startsWith(PREFIX) ? top : undefined;
};

/**
 * Gives every open panel its own step in the history, so Back closes the panel and the page behind it stays.
 * It shares the list in the state of the location with dialogHelper, so both kinds can lie on top of each other.
 */
export class BackStack {
    /** What is open, and how to close it. */
    private readonly open = new Map<string, () => void>();
    private last: Location;
    private isGoingBack = false;
    /** The panel whose step is being taken back. A busy device may do it long after nobody waits for it any more. */
    private leaving?: string;
    private backTimer?: ReturnType<typeof setTimeout>;
    private waiting: (() => void)[] = [];
    private count = 0;

    constructor(private readonly history: RouterHistory) {
        this.last = history.location;
        history.listen(({ action, location }) => this.onChange(action, location));
    }

    /** Returns what to call when the panel closes, for whatever reason. */
    add(close: () => void) {
        const id = `${PREFIX}${Date.now()}-${++this.count}`;
        this.open.set(id, close);
        this.whenIdle(() => this.push(id));

        return () => {
            if (!this.open.delete(id)) return;
            setTimeout(() => {
                if (!this.history.isNavigating && getTop(this.history.location) === id) this.goBack();
            }, CLOSE_DELAY);
        };
    }

    /** How many steps lead from here to the page itself. */
    getDepth() {
        return getIds(this.history.location).length;
    }

    private push(id: string) {
        const { pathname, search, state } = this.history.location;
        const ids = getIds(this.history.location);
        if (!this.open.has(id) || ids.includes(id)) return;
        this.history.push(`${pathname}${search}`, { ...(state as object | null), dialogs: [ ...ids, id ] });
    }

    private goBack() {
        this.isGoingBack = true;
        this.leaving = getTop(this.history.location);
        this.backTimer = setTimeout(() => {
            this.isGoingBack = false;
            this.runWaiting();
        }, BACK_TIMEOUT);
        this.history.back();
    }

    private whenIdle(action: () => void) {
        this.waiting.push(action);
        this.runWaiting();
    }

    private runWaiting() {
        while (this.waiting.length && !this.isGoingBack && !this.history.isNavigating) this.waiting.shift()?.();
    }

    private onChange(action: string, location: Location) {
        // The router also tells about pages that are still loading
        if (location.key !== this.last.key) this.onMove(action, location);
        this.runWaiting();
    }

    private onMove(action: string, location: Location) {
        const before = this.last;
        this.last = location;
        const ids = getIds(location);

        if (action !== 'POP') {
            for (const id of this.open.keys()) {
                if (!ids.includes(id)) setTimeout(() => this.whenIdle(() => this.push(id)), MOVE_DELAY);
            }
            return;
        }

        const top = getTop(location);
        const left = getTop(before);
        const isOurs = this.isGoingBack || (!!left && left === this.leaving);
        this.isGoingBack = false;
        this.leaving = undefined;
        clearTimeout(this.backTimer);

        // A step of a panel that is closed by now, because another page opened from it
        const isEmptyStep = !!top && !this.open.has(top);
        // The same after a refresh, where nobody asked for this step
        const wasEmptyStep = !isOurs && !!left && !this.open.has(left) && !ids.includes(left)
            && before.pathname === location.pathname && before.search === location.search;

        for (const [ id, close ] of [ ...this.open ].reverse()) {
            if (ids.includes(id)) continue;
            this.open.delete(id);
            close();
        }
        if (isEmptyStep || wasEmptyStep) this.goBack();
    }
}
