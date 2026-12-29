/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Router, RouterState } from '@remix-run/router';
import type { History, Listener, Location, To } from 'history';

import Events, { type Event } from 'utils/events';

const HISTORY_UPDATE_EVENT = 'HISTORY_UPDATE';
/** How long to wait for a step back. The browser says nothing when there is nowhere to go. */
const STEP_TIMEOUT = 2000;
/** The same when there is a page to go back to, so the step comes for sure. */
const SURE_STEP_TIMEOUT = 10000;

/** A step back the browser was asked for. */
interface PendingStep {
    /** Not its key, which is the same for every page that was opened by a plain link. */
    from: Location
    timer: ReturnType<typeof setTimeout>
}

/** The router counts the pages in the state of the browser. */
const hasPageBefore = () => typeof window !== 'undefined' && (window.history.state as { idx?: number } | null)?.idx! > 0;

export class RouterHistory implements History {
    _router: Router;
    createHref: (arg: any) => string;
    private step?: PendingStep;
    /** Pages that open when the step is done. */
    private readonly waiting: (() => void)[] = [];
    private isTelling = false;

    constructor(router: Router) {
        this._router = router;

        this._router.subscribe(state => {
            console.debug('[RouterHistory] history update', state);
            if (this.step && state.navigation.state === 'idle' && state.location !== this.step.from) this.endStep();
            this.isTelling = true;
            try {
                Events.trigger(document, HISTORY_UPDATE_EVENT, [ state ]);
            } finally {
                this.isTelling = false;
            }
            queueMicrotask(() => this.runWaiting());
        });

        this.createHref = router.createHref;
    }

    get action() {
        return this._router.state.historyAction;
    }

    get location() {
        return this._router.state.location;
    }

    /** Whether another page is on its way. */
    get isNavigating() {
        return this._router.state.navigation.state !== 'idle';
    }

    /** The same, or a step back is not done yet. */
    get isBusy() {
        return this.isNavigating || !!this.step || !!this.waiting.length;
    }

    back() {
        this.go(-1);
    }

    forward() {
        this.go(1);
    }

    go(delta: number) {
        this.step ??= {
            from: this.location,
            timer: setTimeout(() => {
                this.endStep();
                this.runWaiting();
            }, delta < 0 && hasPageBefore() ? SURE_STEP_TIMEOUT : STEP_TIMEOUT)
        };
        void this._router.navigate(delta);
    }

    push(to: To, state?: any) {
        this.afterStep(() => {
            void this._router.navigate(to, { state });
        });
    }

    replace(to: To, state?: any): void {
        this.afterStep(() => {
            void this._router.navigate(to, { state, replace: true });
        });
    }

    /**
     * The browser takes its time for a step, and more of it on a busy device.
     * A page that opened meanwhile would be the one that is taken back.
     * While the router tells about a move it still finishes it, and would forget to put the next page into the address.
     */
    private afterStep(action: () => void) {
        this.waiting.push(action);
        this.runWaiting();
    }

    private runWaiting() {
        while (this.waiting.length && !this.step && !this.isTelling) this.waiting.shift()?.();
    }

    private endStep() {
        clearTimeout(this.step?.timer);
        this.step = undefined;
    }

    block() {
        // NOTE: We don't seem to use this functionality, so leaving it unimplemented.
        throw new Error('`history.block()` is not implemented');
        return () => undefined;
    }

    listen(listener: Listener) {
        const compatListener = (_e: Event, state: RouterState) => {
            return listener({ action: state.historyAction, location: state.location });
        };

        Events.on(document, HISTORY_UPDATE_EVENT, compatListener);

        return () => Events.off(document, HISTORY_UPDATE_EVENT, compatListener);
    }
}

export const createRouterHistory = (router: Router): RouterHistory => {
    return new RouterHistory(router);
};

/* eslint-enable @typescript-eslint/no-explicit-any */
