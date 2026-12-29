import type { Api } from '@jellyfin/sdk/lib/api';
import { isAxiosError } from 'axios';

import globalize from 'lib/globalize';
import browser from 'scripts/browser';

import { fetchDevices, refreshDevices, registerDevice, removeDevice } from './api';
import { LOCALE_KEY, NOTICE_TEXTS, TEXTS_CACHE, TEXTS_URL } from './describe';
import type { Notice } from './types';

/* eslint-disable compat/compat, @eslint-community/eslint-comments/disable-enable-pair -- getObstacle asks for everything that is used here */

const READY_TIMEOUT = 15000;

/** Why messages cannot reach this device while PipFlick is closed. */
export type Obstacle = 'NeedsHttps' | 'NeedsHomeScreen' | 'Unsupported' | 'Refused';

export const getObstacle = (): Obstacle | null => {
    if (!window.isSecureContext) return 'NeedsHttps';
    const isOnHomeScreen = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
    if (browser.iOS && !isOnHomeScreen) return 'NeedsHomeScreen';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'Unsupported';
    return Notification.permission === 'denied' ? 'Refused' : null;
};

/** Remembers who turned it on in this browser, and with which address. */
const getStorageKey = (userId: string) => `pipflick-push-${userId}`;

const getRegistration = () => Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('The service worker did not start')), READY_TIMEOUT);
    })
]);

export const toBase64Url = (buffer: ArrayBuffer | null) => (
    btoa(String.fromCharCode(...new Uint8Array(buffer ?? new ArrayBuffer(0)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
);

export const fromBase64Url = (text: string) => {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, i => i.charCodeAt(0));
};

/** The address of this browser at its push service. A new one if it belongs to other keys, which happens after the server lost its own. */
const subscribe = async (publicKey: string) => {
    const { pushManager } = await getRegistration();
    const existing = await pushManager.getSubscription();
    if (existing && toBase64Url(existing.options.applicationServerKey) === publicKey) return existing;
    await existing?.unsubscribe();
    return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(publicKey) });
};

const unsubscribe = async (userId: string) => {
    localStorage.removeItem(getStorageKey(userId));
    const { pushManager } = await getRegistration();
    await (await pushManager.getSubscription())?.unsubscribe();
};

const register = async (api: Api, userId: string, subscription: PushSubscription, onlyIfKnown: boolean) => {
    await registerDevice(api, {
        Endpoint: subscription.endpoint,
        PublicKey: toBase64Url(subscription.getKey('p256dh')),
        Secret: toBase64Url(subscription.getKey('auth')),
        TimeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
        OnlyIfKnown: onlyIfKnown
    });
    localStorage.setItem(getStorageKey(userId), subscription.endpoint);
};

let savedTexts: string | undefined;

/** Keeps the texts for the service worker, which speaks no language itself. */
const saveTexts = async () => {
    const texts = JSON.stringify({ ...Object.fromEntries(NOTICE_TEXTS.map(key => [ key, globalize.translate(key) ])), [LOCALE_KEY]: globalize.getCurrentDateTimeLocale() });
    if (texts === savedTexts || !('caches' in window)) return;
    const cache = await caches.open(TEXTS_CACHE);
    await cache.put(TEXTS_URL, new Response(texts, { headers: { 'Content-Type': 'application/json' } }));
    savedTexts = texts;
};

/** Asks for permission, so only call this right after a click. Returns whether it was given. */
export const turnOnPush = async (api: Api, userId: string) => {
    if (await Notification.requestPermission() !== 'granted') return false;
    const { PublicKey } = await fetchDevices(api);
    await register(api, userId, await subscribe(PublicKey), false);
    await saveTexts();
    await refreshDevices();
    return true;
};

export const turnOffPush = async (api: Api, userId: string, id: string) => {
    await removeDevice(api, id);
    await unsubscribe(userId);
    await refreshDevices();
};

/** Browsers change their address now and then, and people travel. Asks nobody anything. */
export const refreshPush = async (api: Api, userId: string) => {
    const known = localStorage.getItem(getStorageKey(userId));
    if (!known || getObstacle() || Notification.permission !== 'granted') return;

    await saveTexts();
    const { PublicKey } = await fetchDevices(api);
    const subscription = await subscribe(PublicKey);
    try {
        await register(api, userId, subscription, subscription.endpoint === known);
    } catch (err) {
        if (!isAxiosError(err) || err.response?.status !== 404) throw err;
        // Removed from the list on another device
        await unsubscribe(userId);
    }
};

/** Takes messages off the screen of this device that were read elsewhere. */
export const closeRead = async (unread: Notice[], unreadCount: number) => {
    // With more than the ones that are loaded, nobody knows about the rest
    if (unread.length < unreadCount || !('serviceWorker' in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const shown = await registration?.getNotifications?.() ?? [];
    const tags = new Set(unread.map(i => i.Tag));
    for (const one of shown) {
        if (one.data?.isInBell && !tags.has(one.tag)) one.close();
    }
};
