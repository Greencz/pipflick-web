/* eslint-disable no-restricted-globals, @eslint-community/eslint-comments/disable-enable-pair -- self is valid in a serviceworker environment */
import { getHeadline, getPictureId, TEXTS_CACHE, TEXTS_URL } from 'apps/modern/features/notifications/describe';

/** Good news about these may come in quietly after the first one. */
const QUIET_KINDS = [ 'Chat', 'List' ];

const getWindows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

/** The page keeps them, because only it knows the language. */
const loadTexts = async () => {
    try {
        const cache = await self.caches.open(TEXTS_CACHE);
        const saved = await cache.match(TEXTS_URL);
        return saved ? await saved.json() : {};
    } catch (err) {
        console.warn('[serviceworker] could not load the texts', err);
        return {};
    }
};

const onPush = async ({ Tag: tag, Notification: notice, IsInBell: isInBell }) => {
    if (!notice) {
        const shown = await self.registration.getNotifications({ tag });
        for (const one of shown) one.close();
        return;
    }

    // An open PipFlick says it itself
    const isTest = notice.Event === 'Test';
    if (isInBell && !isTest && (await getWindows()).some(i => i.visibilityState === 'visible')) return;

    const texts = await loadTexts();
    const { title, body } = getHeadline(notice, key => texts[key] ?? texts.NoticeSomething ?? 'Something new in PipFlick');
    const pictureId = getPictureId(notice);
    await self.registration.showNotification(title, {
        body,
        tag,
        renotify: !QUIET_KINDS.includes(notice.Kind),
        icon: pictureId ? `../Items/${pictureId}/Images/Primary?fillWidth=192&quality=85` : 'favicons/touchicon144.png',
        badge: 'assets/img/notice-badge.png',
        timestamp: Date.parse(notice.Date),
        data: { id: notice.Id, isInBell }
    });
};

const onClick = async ({ id }, action) => {
    const windows = await getWindows();
    const open = windows.find(i => i.visibilityState === 'visible') ?? windows[0];
    let path = '';
    if (id) path = `#/notifications?open=${id}`;
    else if (action === 'restart') path = '#/dashboard';

    if (!open) {
        await self.clients.openWindow(new URL(path, self.registration.scope).href);
        return;
    }
    await open.focus();
    if (path) open.postMessage({ type: 'OpenNotice', id, path });
};

self.addEventListener('push', event => {
    if (event.data) event.waitUntil(onPush(event.data.json()));
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(onClick(event.notification.data ?? {}, event.action));
});

// It keeps nothing of the page, so a new one can take over at once
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
