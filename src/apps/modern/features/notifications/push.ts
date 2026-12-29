import type { Api } from '@jellyfin/sdk/lib/api';
import { isAxiosError } from 'axios';

import globalize from 'lib/globalize';
import browser from 'scripts/browser';

import { askPhone, isInApp } from '../phone/phone';

import { fetchDevices, refreshDevices, registerDevice, removeDevice } from './api';
import { LOCALE_KEY, NOTICE_TEXTS, TEXTS_CACHE, TEXTS_URL } from './describe';
import type { Notice } from './types';

/* eslint-disable compat/compat, @eslint-community/eslint-comments/disable-enable-pair -- getObstacle asks for everything that is used here */

const READY_TIMEOUT = 15000;

/** Why messages cannot reach this device while PipFlick is closed. */
export type Obstacle = 'NeedsHttps' | 'NeedsHomeScreen' | 'Unsupported' | 'Refused';

export const getObstacle = (): Obstacle | null => {
    // The app has its own way, and says so when it is turned on whether the phone allows it
    if (isInApp()) return null;
    if (!window.isSecureContext) return 'NeedsHttps';
    const isOnHomeScreen = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
    if (browser.iOS && !isOnHomeScreen) return 'NeedsHomeScreen';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'Unsupported';
    return Notification.permission === 'denied' ? 'Refused' : null;
};

/** Remembers who turned it on in this browser, and with which address. */
const getStorageKey = (userId: string) => `pipflick-push-${userId}`;

/** Where a server sends messages for this device, and the keys to encrypt them with. */
interface Address {
    endpoint: string
    publicKey: string
    secret: string
}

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
const subscribeBrowser = async (publicKey: string) => {
    const { pushManager } = await getRegistration();
    const existing = await pushManager.getSubscription();
    if (existing && toBase64Url(existing.options.applicationServerKey) === publicKey) return existing;
    await existing?.unsubscribe();
    return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(publicKey) });
};

const subscribe = async (publicKey: string): Promise<Address> => {
    if (isInApp()) return askPhone('pushOn', { key: publicKey });
    const subscription = await subscribeBrowser(publicKey);
    return { endpoint: subscription.endpoint, publicKey: toBase64Url(subscription.getKey('p256dh')), secret: toBase64Url(subscription.getKey('auth')) };
};

const unsubscribe = async (userId: string) => {
    localStorage.removeItem(getStorageKey(userId));
    if (isInApp()) {
        await askPhone('pushOff');
        return;
    }
    const { pushManager } = await getRegistration();
    await (await pushManager.getSubscription())?.unsubscribe();
};

const register = async (api: Api, userId: string, { endpoint, publicKey, secret }: Address, onlyIfKnown: boolean) => {
    await registerDevice(api, {
        Endpoint: endpoint,
        PublicKey: publicKey,
        Secret: secret,
        TimeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
        OnlyIfKnown: onlyIfKnown
    });
    localStorage.setItem(getStorageKey(userId), endpoint);
};

let savedTexts: string | undefined;

/** Keeps the texts for the service worker or the app, which speak no language themselves. */
const saveTexts = async () => {
    const all: Record<string, string> = { ...Object.fromEntries(NOTICE_TEXTS.map(key => [ key, globalize.translate(key) ])), [LOCALE_KEY]: globalize.getCurrentDateTimeLocale() };
    const texts = JSON.stringify(all);
    if (texts === savedTexts) return;
    if (isInApp()) {
        await askPhone('pushTexts', { texts: all });
        savedTexts = texts;
        return;
    }
    if (!('caches' in window)) return;
    const cache = await caches.open(TEXTS_CACHE);
    await cache.put(TEXTS_URL, new Response(texts, { headers: { 'Content-Type': 'application/json' } }));
    savedTexts = texts;
};

/** Whether the person at this device lets PipFlick show messages. */
const allow = async () => (isInApp() ? (await askPhone('pushAllow')).isAllowed : await Notification.requestPermission() === 'granted');

/** Asks for permission, so only call this right after a click. Returns whether it was given. */
export const turnOnPush = async (api: Api, userId: string) => {
    if (!await allow()) return false;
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
    if (!known || getObstacle()) return;
    const isAllowed = isInApp() ? (await askPhone('pushState')).isAllowed : Notification.permission === 'granted';
    if (!isAllowed) return;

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
    if (unread.length < unreadCount) return;
    if (isInApp()) {
        await askPhone('pushKeep', { tags: unread.map(i => i.Tag) });
        return;
    }
    if (!('serviceWorker' in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const shown = await registration?.getNotifications?.() ?? [];
    const tags = new Set(unread.map(i => i.Tag));
    for (const one of shown) {
        if (one.data?.isInBell && !tags.has(one.tag)) one.close();
    }
};
