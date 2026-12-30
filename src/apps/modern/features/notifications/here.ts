import { askPhone, isInApp } from '../phone/phone';

/** Remembers who turned it on in this browser, and with which address. */
export const getStorageKey = (userId: string) => `pipflick-push-${userId}`;

/**
 * Whether messages for this user can really appear here. The server only knows that they could once:
 * the app may have been installed again since, or the permission taken away in the settings of the phone.
 */
export const isOnHere = async (userId: string) => {
    if (!localStorage.getItem(getStorageKey(userId))) return false;
    if (isInApp()) return (await askPhone('pushState')).isAllowed;
    // eslint-disable-next-line compat/compat -- asked for right here
    return 'Notification' in window && Notification.permission === 'granted';
};
