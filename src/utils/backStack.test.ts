// @vitest-environment node
import { createMemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RouterHistory } from 'components/router/routerHistory';

import { BackStack } from './backStack';

const wait = (ms = 80) => new Promise(resolve => {
    setTimeout(resolve, ms);
});

describe('BackStack', () => {
    let history: RouterHistory;
    let stack: BackStack;
    const path = () => history.location.pathname;

    beforeEach(async () => {
        // Only somewhere to keep the listeners
        vi.stubGlobal('document', {});
        const router = createMemoryRouter([ { path: '*' } ], { initialEntries: [ '/movies' ] });
        history = new RouterHistory(router as unknown as ConstructorParameters<typeof RouterHistory>[0]);
        stack = new BackStack(history);
        history.push('/film');
        await wait(10);
    });

    it('closes the panel on Back and keeps the page', async () => {
        const close = vi.fn();
        stack.add(close);
        await wait(10);
        history.back();
        await wait();
        expect(close).toHaveBeenCalledOnce();
        expect(path()).toBe('/film');
        history.back();
        await wait();
        expect(path()).toBe('/movies');
    });

    it('leaves no step behind when the panel closes by itself', async () => {
        const close = vi.fn();
        const remove = stack.add(close);
        await wait(10);
        remove();
        await wait();
        expect(close).not.toHaveBeenCalled();
        expect(stack.getDepth()).toBe(0);
        history.back();
        await wait();
        expect(path()).toBe('/movies');
    });

    it('closes only the one on top', async () => {
        const closePanel = vi.fn();
        const closeForm = vi.fn();
        const removePanel = stack.add(closePanel);
        stack.add(closeForm);
        await wait(10);
        history.back();
        await wait();
        expect(closeForm).toHaveBeenCalledOnce();
        expect(closePanel).not.toHaveBeenCalled();
        removePanel();
        await wait();
        expect(path()).toBe('/film');
        expect(stack.getDepth()).toBe(0);
    });

    it('takes both steps back when a panel closes with its form', async () => {
        const removes = [ stack.add(vi.fn()), stack.add(vi.fn()) ];
        await wait(10);
        removes.forEach(remove => {
            remove();
        });
        await wait();
        expect(stack.getDepth()).toBe(0);
        history.back();
        await wait();
        expect(path()).toBe('/movies');
    });

    it('does not undo the page that a button of the panel opened', async () => {
        const remove = stack.add(vi.fn());
        await wait(10);
        remove();
        history.push('/friends');
        await wait();
        expect(path()).toBe('/friends');
        // and Back skips the step of the closed panel
        history.back();
        await wait();
        expect(path()).toBe('/film');
        expect(stack.getDepth()).toBe(0);
    });

    it('does not take away a page that opens while the browser is still going back', async () => {
        const navigate = history._router.navigate.bind(history._router) as (delta: number) => Promise<void>;
        // A busy phone takes its time for a step back
        vi.spyOn(history._router, 'navigate').mockImplementation(((to: number | string, options?: object) => {
            if (typeof to !== 'number') return (navigate as unknown as (to: string, options?: object) => Promise<void>)(to, options);
            setTimeout(() => {
                void navigate(to);
            }, 150);
            return Promise.resolve();
        }) as never);
        const remove = stack.add(vi.fn());
        await wait(10);
        remove();
        await wait(60);
        history.push('/video');
        await wait(250);
        expect(path()).toBe('/video');
        history.back();
        await wait(250);
        expect(path()).toBe('/film');
        expect(stack.getDepth()).toBe(0);
    });

    it('goes back only once when the browser takes longer than anybody waits', async () => {
        const navigate = history._router.navigate.bind(history._router) as (delta: number) => Promise<void>;
        const steps = vi.spyOn(history._router, 'navigate').mockImplementation(((delta: number) => {
            setTimeout(() => {
                void navigate(delta);
            }, 700);
            return Promise.resolve();
        }) as never);
        steps.mockImplementationOnce(navigate as never);
        const remove = stack.add(vi.fn());
        await wait(10);
        remove();
        await wait(1700);
        expect(steps.mock.calls.filter(([ to ]) => typeof to === 'number')).toHaveLength(1);
        expect(path()).toBe('/film');
        expect(stack.getDepth()).toBe(0);
    });

    it('opens a page although there is nowhere to go back to', async () => {
        vi.useFakeTimers();
        try {
            vi.spyOn(history._router, 'navigate').mockImplementationOnce((() => Promise.resolve()) as never);
            history.back();
            history.push('/friends');
            expect(path()).toBe('/film');
            await vi.advanceTimersByTimeAsync(2100);
            expect(path()).toBe('/friends');
        } finally {
            vi.useRealTimers();
        }
    });

    it('opens one panel right after another', async () => {
        const second = vi.fn();
        const remove = stack.add(vi.fn());
        await wait(10);
        remove();
        await wait(55);
        stack.add(second);
        await wait();
        expect(second).not.toHaveBeenCalled();
        history.back();
        await wait();
        expect(second).toHaveBeenCalledOnce();
        expect(path()).toBe('/film');
    });

    it('does not close a panel because the page behind it changed', async () => {
        const close = vi.fn();
        stack.add(close);
        await wait(10);
        history.push('/video');
        await wait(1100);
        expect(close).not.toHaveBeenCalled();
        history.back();
        await wait();
        expect(close).toHaveBeenCalledOnce();
        expect(path()).toBe('/video');
    });
});
