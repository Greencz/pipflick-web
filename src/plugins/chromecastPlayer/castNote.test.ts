import { afterEach, describe, expect, it, vi } from 'vitest';

import { getCastNote } from './castNote';

const plugins = vi.hoisted((): { id: string }[] => []);
vi.mock('components/pluginManager', () => ({ pluginManager: { plugins } }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));

describe('the note about Google Cast', () => {
    afterEach(() => {
        plugins.length = 0;
        vi.unstubAllGlobals();
    });

    it('names other browsers when this one has no Cast', () => {
        expect(getCastNote()).toBe('CastUnsupported');
    });

    it('says that http is the reason, but not in the app, which brings its own Cast', () => {
        plugins.push({ id: 'chromecast' });
        vi.stubGlobal('isSecureContext', false);
        vi.stubGlobal('chrome', {});
        expect(getCastNote()).toBe('CastUnsupportedHttp');
        vi.stubGlobal('chrome', { cast: { isAvailable: true } });
        expect(getCastNote()).toBeUndefined();
    });

    it('is not there when everything works', () => {
        plugins.push({ id: 'chromecast' });
        vi.stubGlobal('isSecureContext', true);
        expect(getCastNote()).toBeUndefined();
    });
});
