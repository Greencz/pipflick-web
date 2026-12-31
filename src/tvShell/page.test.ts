import { afterEach, describe, expect, it, vi } from 'vitest';

import { askShell, getShell } from './page';

describe('the app around the page', () => {
    afterEach(() => {
        window.history.replaceState(null, '', '/');
        vi.unstubAllGlobals();
    });

    it('is not there in a browser', () => {
        vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() });
        expect(getShell()).toBeUndefined();
        expect(askShell('exit')).toBe(false);
    });

    it('hears what it is asked', () => {
        window.history.replaceState(null, '', '/web/?tvapp=vega#/home');
        expect(askShell('exit')).toBe(false);
        const postMessage = vi.fn();
        vi.stubGlobal('ReactNativeWebView', { postMessage });
        expect(askShell('servers')).toBe(true);
        expect(postMessage).toHaveBeenCalledWith('pipflick:servers');
    });

    it('is the page around this one on LG', () => {
        window.history.replaceState(null, '', '/web/?tvapp=lg#/home');
        const postMessage = vi.fn();
        vi.stubGlobal('parent', { postMessage });
        expect(askShell('ready')).toBe(true);
        expect(postMessage).toHaveBeenCalledWith('pipflick:ready', '*');
    });
});
