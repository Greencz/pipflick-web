import { describe, expect, it, vi } from 'vitest';

vi.mock('components/alert', () => ({ default: vi.fn() }));
vi.mock('lib/globalize', () => ({ default: {} }));
vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));

import { compareVersions } from './fit';

describe('compareVersions', () => {
    it.each([
        [ '12.4.0', '12.4.0', 0 ],
        [ '12.4.0', '12.4.7', 0 ],
        [ '12.4.0', '12.10.0', -1 ],
        [ '13.0.0', '12.10.0', 1 ],
        [ '12.4.0', '', 0 ]
    ])('%s and %s', (own, other, order) => {
        expect(compareVersions(own, other)).toBe(order);
    });
});
