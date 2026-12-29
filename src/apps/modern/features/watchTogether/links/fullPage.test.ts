import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({ isInApp: true }));
const shell = vi.hoisted(() => ({ enableFullscreen: vi.fn(), disableFullscreen: vi.fn() }));
vi.mock('apps/modern/features/phone/phone', () => ({ isInApp: () => phone.isInApp }));
vi.mock('scripts/shell', () => ({ default: shell }));

import { canBeFull, isFullPage, leaveFullPage, toggleFullPage } from './fullPage';

const hasLayout = () => document.documentElement.classList.contains('isFullPage');

describe('full screen of a link in the app', () => {
    beforeEach(() => {
        phone.isInApp = true;
        vi.clearAllMocks();
    });
    afterEach(leaveFullPage);

    it('asks the app and changes the layout, there and back', () => {
        expect(canBeFull()).toBe(true);
        toggleFullPage();
        expect([ isFullPage(), hasLayout() ]).toEqual([ true, true ]);
        expect(shell.enableFullscreen).toHaveBeenCalledOnce();

        toggleFullPage();
        expect([ isFullPage(), hasLayout() ]).toEqual([ false, false ]);
        expect(shell.disableFullscreen).toHaveBeenCalledOnce();
    });

    it('ends with the page, and only when it was on', () => {
        leaveFullPage();
        expect(shell.disableFullscreen).not.toHaveBeenCalled();
        toggleFullPage();
        leaveFullPage();
        expect(hasLayout()).toBe(false);
        expect(shell.disableFullscreen).toHaveBeenCalledOnce();
    });

    it('leaves browsers to their own full screen', () => {
        phone.isInApp = false;
        toggleFullPage();
        expect(hasLayout()).toBe(false);
        expect(shell.enableFullscreen).not.toHaveBeenCalled();
    });
});
