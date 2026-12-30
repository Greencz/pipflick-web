import { beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({ isInApp: vi.fn(), askPhone: vi.fn() }));
vi.mock('../phone/phone', () => phone);

import { getStorageKey, isOnHere } from './here';

describe('whether messages can appear here', () => {
    beforeEach(() => {
        localStorage.clear();
        phone.isInApp.mockReturnValue(true);
        phone.askPhone.mockResolvedValue({ isAllowed: true });
    });

    it('is so when it was turned on here and the phone allows it', async () => {
        localStorage.setItem(getStorageKey('u'), 'endpoint');
        expect(await isOnHere('u')).toBe(true);
    });

    it('is not so for somebody else, or after the app was installed again', async () => {
        localStorage.setItem(getStorageKey('u'), 'endpoint');
        expect(await isOnHere('v')).toBe(false);
        localStorage.clear();
        expect(await isOnHere('u')).toBe(false);
    });

    it('is not so when the permission was taken away', async () => {
        localStorage.setItem(getStorageKey('u'), 'endpoint');
        phone.askPhone.mockResolvedValue({ isAllowed: false });
        expect(await isOnHere('u')).toBe(false);
        phone.isInApp.mockReturnValue(false);
        vi.stubGlobal('Notification', { permission: 'default' });
        expect(await isOnHere('u')).toBe(false);
        vi.unstubAllGlobals();
    });
});
