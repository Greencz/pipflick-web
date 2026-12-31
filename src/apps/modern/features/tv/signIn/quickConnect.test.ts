import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { formatCode, getSignInAddress, watchQuickConnect } from './quickConnect';

describe('formatCode', () => {
    it('puts a space in the middle', () => {
        expect(formatCode('482913')).toBe('482 913');
        expect(formatCode('')).toBe('');
    });
});

describe('getSignInAddress', () => {
    it('is the page that is open', () => {
        expect(getSignInAddress('https://films.example.com/web/?a=1#/login', 'https://films.example.com', '482913')).toBe('https://films.example.com/web/#/quickconnect?code=482913');
        expect(getSignInAddress('https://example.com/films/web/index.html#/login', 'https://example.com/films/', '1')).toBe('https://example.com/films/web/index.html#/quickconnect?code=1');
    });

    it('is the page of the server when an app brings its own pages', () => {
        expect(getSignInAddress('file:///opt/app/index.html#/login', 'https://192.0.2.7:8096', '482913')).toBe('https://192.0.2.7:8096/web/#/quickconnect?code=482913');
        expect(getSignInAddress('https://192.0.2.70/web/#/login', 'https://192.0.2.7', '1')).toBe('https://192.0.2.7/web/#/quickconnect?code=1');
    });
});

describe('watchQuickConnect', () => {
    const server = { initiate: vi.fn(), check: vi.fn() };
    const listener = { onCode: vi.fn(), onApproved: vi.fn(), onSwitchedOff: vi.fn(), onTrouble: vi.fn() };
    let stop: () => void;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.resetAllMocks();
        server.initiate.mockResolvedValueOnce({ Code: '111111', Secret: 'one' }).mockResolvedValue({ Code: '222222', Secret: 'two' });
        server.check.mockResolvedValue({ Authenticated: false });
        stop = watchQuickConnect(server, listener);
    });

    afterEach(() => {
        stop();
        vi.useRealTimers();
    });

    it('signs in once somebody says yes, and only once', async () => {
        await vi.advanceTimersByTimeAsync(5000);
        expect(listener.onCode).toHaveBeenCalledWith('111111');
        expect(listener.onApproved).not.toHaveBeenCalled();
        server.check.mockResolvedValue({ Authenticated: true });
        await vi.advanceTimersByTimeAsync(10_000);
        expect(listener.onApproved).toHaveBeenCalledTimes(1);
        expect(listener.onApproved).toHaveBeenCalledWith('one');
    });

    it('shows a new code when the old one is over', async () => {
        await vi.advanceTimersByTimeAsync(100);
        server.check.mockRejectedValueOnce({ status: 404 });
        await vi.advanceTimersByTimeAsync(5000);
        expect(listener.onCode).toHaveBeenLastCalledWith('222222');
        expect(listener.onTrouble).not.toHaveBeenCalledWith(true);
    });

    it('keeps the code while the server does not answer', async () => {
        await vi.advanceTimersByTimeAsync(100);
        server.check.mockRejectedValueOnce(new TypeError('no network'));
        await vi.advanceTimersByTimeAsync(5000);
        expect(listener.onTrouble).toHaveBeenCalledWith(true);
        expect(listener.onTrouble).toHaveBeenLastCalledWith(false);
        expect(server.initiate).toHaveBeenCalledTimes(1);
    });

    it('gives up when the server does not allow it any more', async () => {
        await vi.advanceTimersByTimeAsync(100);
        server.check.mockRejectedValue({ status: 401 });
        await vi.advanceTimersByTimeAsync(10_000);
        expect(listener.onSwitchedOff).toHaveBeenCalledTimes(1);
        expect(server.check).toHaveBeenCalledTimes(1);
    });

    it('asks nothing after the page was left', async () => {
        await vi.advanceTimersByTimeAsync(100);
        stop();
        await vi.advanceTimersByTimeAsync(10_000);
        expect(server.check).not.toHaveBeenCalled();
    });
});
