import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { checkConnection, isConnectionLost, listenToConnection, onConnectionBack } from './connection';
import { isLoadError, mayReload } from './pageLoad';

const answer = (status: number) => Promise.resolve({ ok: status < 300, status } as Response);
const nothing = () => Promise.reject(new TypeError('Failed to fetch'));

describe('the connection to PipFlick', () => {
    const ask = vi.fn<() => Promise<Response>>();

    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('fetch', ask);
    });

    afterEach(async () => {
        // It is one for the whole page
        ask.mockImplementation(() => answer(200));
        await vi.advanceTimersByTimeAsync(20000);
        ask.mockReset();
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    const check = async () => {
        const result = checkConnection();
        await vi.advanceTimersByTimeAsync(1000);
        return result;
    };

    it('does not believe in one lost request', async () => {
        ask.mockImplementationOnce(nothing).mockImplementation(() => answer(200));
        expect(await check()).toBe(true);
        expect(isConnectionLost()).toBe(false);
    });

    it('says once that it is gone, asks again by itself, and says once that it is back', async () => {
        const onChange = vi.fn();
        const onBack = vi.fn();
        const forget = [ listenToConnection(onChange), onConnectionBack(onBack) ];
        ask.mockImplementation(nothing);
        expect(await check()).toBe(false);
        expect(isConnectionLost()).toBe(true);
        await vi.advanceTimersByTimeAsync(9000);
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onBack).not.toHaveBeenCalled();

        ask.mockImplementation(() => answer(200));
        await vi.advanceTimersByTimeAsync(4000);
        expect(isConnectionLost()).toBe(false);
        expect(onChange).toHaveBeenCalledTimes(2);
        expect(onBack).toHaveBeenCalledTimes(1);

        const asked = ask.mock.calls.length;
        await vi.advanceTimersByTimeAsync(20000);
        expect(ask).toHaveBeenCalledTimes(asked);
        for (const i of forget) i();
    });

    it('knows when PipFlick only starts, or something else answers in its place', async () => {
        ask.mockImplementation(() => answer(503));
        expect(await check()).toBe(false);
    });

    it('does not wait for ever', async () => {
        ask.mockImplementation(() => new Promise(() => { /* a tunnel */ }));
        const result = checkConnection();
        await vi.advanceTimersByTimeAsync(13000);
        expect(await result).toBe(false);
    });

    it('asks once for everybody who wants to know at the same time', async () => {
        ask.mockImplementation(() => answer(200));
        await Promise.all([ check(), check() ]);
        expect(ask).toHaveBeenCalledTimes(1);
    });
});

describe('a page that did not load', () => {
    it('is known by its error', () => {
        const chunk = Object.assign(new Error('Loading CSS chunk 17420 failed.'), { name: 'ChunkLoadError' });
        expect(isLoadError(chunk)).toBe(true);
        expect(isLoadError(new TypeError('Failed to fetch'))).toBe(true);
        expect(isLoadError(new TypeError('x is undefined'))).toBe(false);
        expect(isLoadError(null)).toBe(false);
    });

    it('is loaded again once, not round and round', () => {
        sessionStorage.clear();
        expect(mayReload(100000)).toBe(true);
        expect(mayReload(110000)).toBe(false);
        expect(mayReload(140000)).toBe(true);
    });
});
