import { describe, expect, it, vi } from 'vitest';

import { fromBase64Url, toBase64Url } from './push';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('./api', () => ({}));

describe('the keys of a device', () => {
    it('come through as they were', () => {
        const bytes = Uint8Array.from([ 4, 251, 255, 0, 62, 63 ]);
        const text = toBase64Url(bytes.buffer);
        expect(text).toBe('BPv_AD4_');
        expect(Array.from(fromBase64Url(text))).toEqual(Array.from(bytes));
        expect(toBase64Url(null)).toBe('');
    });
});
