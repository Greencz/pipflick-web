/**
 * The name of this fork. To rename it, change it here, in `src/index.html` and in `src/manifest.json`,
 * then run `node scripts/brandImages.mjs` to redraw the images.
 */
export const BRAND_NAME = 'Home Cinema';

/** The project this fork is built from. Always credited, never replaced. */
export const UPSTREAM_NAME = 'Jellyfin';

/** Swap the upstream project name for ours in a translated string. */
export const applyBrand = (text: string) => text.split(UPSTREAM_NAME).join(BRAND_NAME);
