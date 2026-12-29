// @vitest-environment node
import { createMemoryHistory, createRouter } from '@remix-run/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RouterHistory } from './routerHistory';

const wait = (ms = 20) => new Promise(resolve => {
    setTimeout(resolve, ms);
});

describe('RouterHistory', () => {
    // What the browser would have in its address
    const address = createMemoryHistory({ initialEntries: [ '/home' ] });
    let history: RouterHistory;
    /** Pages of the app are loaded when they open for the first time. */
    let load = () => wait(5);
    /** Not a fixed time, because a busy computer needs more of it. */
    const settle = () => vi.waitFor(() => expect(history.isBusy).toBe(false), { timeout: 2000, interval: 5 });
    // A browser takes its time for a step
    const { go } = address;
    address.go = delta => {
        setTimeout(() => go(delta), 5);
    };

    beforeEach(async () => {
        // Only somewhere to keep the listeners
        vi.stubGlobal('document', {});
        address.replace('/home');
        load = () => wait(5);
        const lazy = () => load().then(() => ({ handle: 'page' }));
        const routes = [ { path: '/watch', lazy }, { path: '/video', lazy }, { path: '*' } ];
        const router = createRouter({ routes, history: address });
        router.initialize();
        history = new RouterHistory(router);
        history.push('/home', { dialogs: [ 'panel' ] });
        await settle();
    });

    it('puts a page into the address that opens while a panel takes its step back', async () => {
        history.back();
        history.push('/watch');
        await settle();
        expect(history.location.pathname).toBe('/watch');
        expect(address.location.pathname).toBe('/watch');

        history.back();
        await settle();
        expect(address.location.pathname).toBe('/home');
        expect(address.location.state).toBeNull();
    });

    it('does the same for a page that opens because of a move', async () => {
        const stop = history.listen(({ location }) => {
            if (location.pathname !== '/details') return;
            stop();
            history.push('/video');
        });
        history.push('/details');
        await settle();
        expect(address.location.pathname).toBe('/video');
        history.back();
        await settle();
        expect(address.location.pathname).toBe('/details');
    });

    it('knows when nothing moves any more', async () => {
        expect(history.isBusy).toBe(false);
        history.back();
        expect(history.isBusy).toBe(true);
        let loaded = () => { /* set below */ };
        const asked = new Promise<void>(started => {
            load = () => {
                started();
                return new Promise<void>(resolve => {
                    loaded = resolve;
                });
            };
        });
        history.push('/watch');
        await asked;
        expect(history.isBusy).toBe(true);
        loaded();
        await settle();
        expect(history.location.pathname).toBe('/watch');
    });

    it('notices a step between pages that were opened by plain links', async () => {
        const seen: string[] = [];
        // The browser knows no key for them
        const plain = createMemoryHistory({ initialEntries: [ { pathname: '/details', key: 'default' }, { pathname: '/home', key: 'default' } ] });
        const router = createRouter({ routes: [ { path: '*' } ], history: plain });
        router.initialize();
        history = new RouterHistory(router);
        history.listen(({ location }) => seen.push(location.pathname));
        history.back();
        history.push('/watch');
        await settle();
        expect(plain.location.pathname).toBe('/watch');
        expect(seen).toContain('/details');
    });

    it('opens the waiting pages in their order', async () => {
        history.back();
        history.push('/one');
        history.push('/two');
        await settle();
        expect(address.location.pathname).toBe('/two');
    });
});
