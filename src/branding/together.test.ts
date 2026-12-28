import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { setTogether } from './together';

const getTabIcon = () => document.querySelector<HTMLLinkElement>('link[rel="shortcut icon"]')?.href ?? '';

describe('setTogether', () => {
    beforeEach(() => {
        document.head.innerHTML = '<link rel="apple-touch-icon" href="touch.png"><link rel="shortcut icon" href="start.ico">';
    });

    afterEach(() => {
        setTogether(false);
    });

    it('shows two robins in the browser tab with a group, and one again after it', () => {
        setTogether(true);
        expect(getTabIcon()).toContain('favicon-together.png');
        setTogether(false);
        expect(getTabIcon()).toContain('favicon.png');
    });

    it('leaves the icon for the home screen of a phone alone', () => {
        setTogether(true);
        expect(document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')?.href).toContain('touch.png');
    });

    it('does nothing when nothing changed', () => {
        setTogether(false);
        expect(getTabIcon()).toContain('start.ico');
    });
});
