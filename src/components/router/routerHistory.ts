/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Router, RouterState } from '@remix-run/router';
import type { History, Listener, To } from 'history';

import Events, { type Event } from 'utils/events';

const HISTORY_UPDATE_EVENT = 'HISTORY_UPDATE';
/** How long to wait for a step back. The browser says nothing when there is nowhere to go. */
const STEP_TIMEOUT = 2000;

/** A step back the browser was asked for, and what has to wait until it is done. */
interface PendingStep {
    from: string
    timer: ReturnType<typeof setTimeout>
    waiting: (() => void)[]
}

export class RouterHistory implements History {
    _router: Router;
    createHref: (arg: any) => string;
    private step?: PendingStep;

    constructor(router: Router) {
        this._router = router;

        this._router.subscribe(state => {
            console.debug('[RouterHistory] history update', state);
            const isDone = !!this.step && state.navigation.state === 'idle' && state.location.key !== this.step.from;
            const waiting = isDone ? this.endStep() : [];
            Events.trigger(document, HISTORY_UPDATE_EVENT, [ state ]);
            // A listener may have asked for another step
            for (const action of waiting) this.afterStep(action);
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

    back() {
        this.go(-1);
    }

    forward() {
        this.go(1);
    }

    go(delta: number) {
        this.step ??= {
            from: this.location.key,
            timer: setTimeout(() => {
                for (const action of this.endStep()) this.afterStep(action);
            }, STEP_TIMEOUT),
            waiting: []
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
     */
    private afterStep(action: () => void) {
        if (this.step) this.step.waiting.push(action);
        else action();
    }

    private endStep() {
        const waiting = this.step?.waiting ?? [];
        clearTimeout(this.step?.timer);
        this.step = undefined;
        return waiting;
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

export const createRouterHistory = (router: Router): History => {
    return new RouterHistory(router);
};

/* eslint-enable @typescript-eslint/no-explicit-any */
