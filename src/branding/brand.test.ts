import { describe, expect, it } from 'vitest';

import { applyBrand, BRAND_NAME } from './brand';

describe('applyBrand', () => {
    it('replaces every mention of the upstream name', () => {
        expect(applyBrand('Restart Jellyfin? Jellyfin will stop.')).toBe(`Restart ${BRAND_NAME}? ${BRAND_NAME} will stop.`);
    });

    it('leaves other text and lowercase paths alone', () => {
        expect(applyBrand('/var/lib/jellyfin')).toBe('/var/lib/jellyfin');
        expect(applyBrand('')).toBe('');
    });
});
