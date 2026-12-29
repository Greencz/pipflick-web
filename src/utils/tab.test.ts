import { beforeEach, describe, expect, it, vi } from 'vitest';

const load = async () => {
    vi.resetModules();
    return (await import('./tab')).tabName;
};

describe('tabName', () => {
    beforeEach(() => {
        sessionStorage.clear();
    });

    it('stays the same when the page is loaded again', async () => {
        const name = await load();
        window.dispatchEvent(new Event('pagehide'));
        expect(await load()).toBe(name);
    });

    it('is a new one for a copy of a tab that is still open', async () => {
        const name = await load();
        expect(sessionStorage.length).toBe(0);
        expect(await load()).not.toBe(name);
    });

    it('is not left behind when the page comes back without loading', async () => {
        await load();
        window.dispatchEvent(new Event('pagehide'));
        window.dispatchEvent(new Event('pageshow'));
        expect(sessionStorage.length).toBe(0);
    });
});
