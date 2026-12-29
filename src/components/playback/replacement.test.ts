import { describe, expect, it, vi } from 'vitest';

import { findReplacement } from './replacement';

describe('findReplacement', () => {
    it('waits until the library knows the new file', async () => {
        const ask = vi.fn().mockResolvedValueOnce({ ItemId: null }).mockResolvedValueOnce({ ItemId: null }).mockResolvedValue({ ItemId: 'new' });
        const onWait = vi.fn();
        expect(await findReplacement(ask, () => true, onWait, 0)).toBe('new');
        expect(onWait).toHaveBeenCalledTimes(1);
    });

    it('finds nothing when the film was not replaced', async () => {
        const onWait = vi.fn();
        expect(await findReplacement(() => Promise.reject(new Error('404')), () => true, onWait, 0)).toBeUndefined();
        expect(onWait).not.toHaveBeenCalled();
    });

    it('gives up after a while', async () => {
        const ask = vi.fn().mockResolvedValue({ ItemId: null });
        expect(await findReplacement(ask, () => true, undefined, 0)).toBeUndefined();
        expect(ask).toHaveBeenCalledTimes(45);
    });

    it('does nothing when the film is closed meanwhile', async () => {
        let isOpen = true;
        expect(await findReplacement(() => {
            isOpen = false;
            return Promise.resolve({ ItemId: 'new' });
        }, () => isOpen, undefined, 0)).toBeUndefined();
    });
});
