/**
 * The name of this fork. To rename it, change it here, in `src/index.html` and in `src/manifest.json`.
 * The drawings are in `art`, the banners there have the name in them. After changing one, run
 * `node scripts/brandImages.mjs` to make the images again.
 */
export const BRAND_NAME = 'PipFlick';

/** The project this fork is built from. Always credited, never replaced. */
export const UPSTREAM_NAME = 'Jellyfin';

/** Swap the upstream project name for ours in a translated string. */
export const applyBrand = (text: string) => text.split(UPSTREAM_NAME).join(BRAND_NAME);
