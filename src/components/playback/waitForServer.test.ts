import { describe, expect, it, vi } from 'vitest';

import { waitForServer } from './waitForServer';

describe('waitForServer', () => {
    it('knows that the server was there all the time', async () => {
        expect(await waitForServer(() => Promise.resolve(), () => true, 0)).toBe(false);
    });

    it('asks again until the server is back', async () => {
        const ask = vi.fn().mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
        expect(await waitForServer(ask, () => true, 0)).toBe(true);
        expect(ask).toHaveBeenCalledTimes(3);
    });

    it('stops when the film is closed meanwhile', async () => {
        const ask = vi.fn().mockRejectedValue(new Error('offline'));
        expect(await waitForServer(ask, () => ask.mock.calls.length < 2, 0)).toBeUndefined();
        expect(ask).toHaveBeenCalledTimes(2);
    });

    it('does nothing when the film is closed before the answer', async () => {
        let isOpen = true;
        expect(await waitForServer(() => {
            isOpen = false;
            return Promise.resolve();
        }, () => isOpen, 0)).toBeUndefined();
    });
});
