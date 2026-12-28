import { describe, expect, it } from 'vitest';

import { getChatHeight, hasRoomForSide, isSideOnly, shouldStayOpen } from './chatPull';

describe('chat below the film', () => {
    it('opens and closes after a small, clear movement', () => {
        expect(shouldStayOpen(false, 0.1)).toBe(false);
        expect(shouldStayOpen(false, 0.3)).toBe(true);
        expect(shouldStayOpen(true, 0.9)).toBe(true);
        expect(shouldStayOpen(true, 0.7)).toBe(false);
    });

    it('leaves room for the film', () => {
        expect(getChatHeight(390, 844)).toBe(480);
        expect(getChatHeight(390, 500)).toBe(290);
        expect(getChatHeight(1280, 800)).toBe(336);
    });

    it('goes to the side on a phone held sideways', () => {
        expect(isSideOnly(844, 390)).toBe(true);
        expect(hasRoomForSide(844, 390)).toBe(true);
        expect(isSideOnly(390, 844)).toBe(false);
        expect(hasRoomForSide(390, 844)).toBe(false);
        expect(hasRoomForSide(1280, 800)).toBe(true);
    });
});
