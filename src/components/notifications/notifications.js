import Events from '../../utils/events.ts';
import globalize from '../../lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';

import NotificationIcon from './notificationicon.png';

let serviceWorkerRegistration;

function closeAfter(notification, timeoutMs) {
    setTimeout(function () {
        if (notification.close) {
            notification.close();
        } else if (notification.cancel) {
            notification.cancel();
        }
    }, timeoutMs);
}

function resetRegistration() {
    /* eslint-disable-next-line compat/compat */
    const serviceWorker = navigator.serviceWorker;
    if (serviceWorker) {
        serviceWorker.ready.then(function (registration) {
            serviceWorkerRegistration = registration;
        });
    }
}

resetRegistration();

function showPersistentNotification(title, options) {
    serviceWorkerRegistration.showNotification(title, options);
}

function showNonPersistentNotification(title, options, timeoutMs) {
    try {
        const notif = new Notification(title, options); /* eslint-disable-line compat/compat */

        if (notif.show) {
            notif.show();
        }

        if (timeoutMs) {
            closeAfter(notif, timeoutMs);
        }
    } catch (err) {
        if (options.actions) {
            options.actions = [];
            showNonPersistentNotification(title, options, timeoutMs);
        } else {
            throw err;
        }
    }
}

function showNotification(options, timeoutMs, apiClient) {
    // Nobody is asked for it here. There is a button for that on the page about notifications.
    if (window.Notification?.permission !== 'granted') return;

    const title = options.title;

    options.data = options.data || {};
    options.data.serverId = apiClient.serverInfo().Id;
    options.icon = options.icon || NotificationIcon;
    options.badge = options.badge || NotificationIcon;

    resetRegistration();

    if (serviceWorkerRegistration) {
        showPersistentNotification(title, options);
        return;
    }

    showNonPersistentNotification(title, options, timeoutMs);
}

function showPackageInstallNotification(apiClient, installation, status) {
    apiClient.getCurrentUser().then(function (user) {
        if (!user.Policy.IsAdministrator) {
            return;
        }

        const notification = {
            tag: 'install' + installation.Id,
            data: {}
        };

        if (status === 'completed') {
            notification.title = globalize.translate('PackageInstallCompleted', installation.Name, installation.Version);
            notification.vibrate = true;
        } else if (status === 'cancelled') {
            notification.title = globalize.translate('PackageInstallCancelled', installation.Name, installation.Version);
        } else if (status === 'failed') {
            notification.title = globalize.translate('PackageInstallFailed', installation.Name, installation.Version);
            notification.vibrate = true;
        } else if (status === 'progress') {
            notification.title = globalize.translate('InstallingPackage', installation.Name, installation.Version);

            notification.actions =
                [
                    {
                        action: 'cancel-install',
                        title: globalize.translate('ButtonCancel'),
                        icon: NotificationIcon
                    }
                ];

            notification.data.id = installation.id;
        }

        if (status === 'progress') {
            const percentComplete = Math.round(installation.PercentComplete || 0);

            notification.body = percentComplete + '% complete.';
        }

        const timeout = status === 'cancelled' ? 5000 : 0;

        showNotification(notification, timeout, apiClient);
    });
}

const subscriptions = [];

function subscribeToApiClient(apiClient) {
    const clientSubscriptions = [
        apiClient.subscribe?.([OutboundWebSocketMessageType.PackageInstallationCompleted], ({ Data }) => {
            showPackageInstallNotification(apiClient, Data, 'completed');
        }),
        apiClient.subscribe?.([OutboundWebSocketMessageType.PackageInstallationFailed], ({ Data }) => {
            showPackageInstallNotification(apiClient, Data, 'failed');
        }),
        apiClient.subscribe?.([OutboundWebSocketMessageType.PackageInstallationCancelled], ({ Data }) => {
            showPackageInstallNotification(apiClient, Data, 'cancelled');
        }),
        apiClient.subscribe?.([OutboundWebSocketMessageType.PackageInstalling], ({ Data }) => {
            showPackageInstallNotification(apiClient, Data, 'progress');
        }),

        apiClient.subscribe?.([OutboundWebSocketMessageType.ServerShuttingDown], () => {
            const serverId = apiClient.serverInfo().Id;
            const notification = {
                tag: 'restart' + serverId,
                title: globalize.translate('ServerNameIsShuttingDown', apiClient.serverInfo().Name)
            };
            showNotification(notification, 0, apiClient);
        }),

        apiClient.subscribe?.([OutboundWebSocketMessageType.ServerRestarting], () => {
            const serverId = apiClient.serverInfo().Id;
            const notification = {
                tag: 'restart' + serverId,
                title: globalize.translate('ServerNameIsRestarting', apiClient.serverInfo().Name)
            };
            showNotification(notification, 0, apiClient);
        }),

        apiClient.subscribe?.([OutboundWebSocketMessageType.RestartRequired], () => {
            const serverId = apiClient.serverInfo().Id;
            const notification = {
                tag: 'restart' + serverId,
                title: globalize.translate('PleaseRestartServerName', apiClient.serverInfo().Name)
            };

            notification.actions =
                [
                    {
                        action: 'restart',
                        title: globalize.translate('Restart'),
                        icon: NotificationIcon
                    }
                ];

            showNotification(notification, 0, apiClient);
        })
    ].filter(Boolean);

    return () => clientSubscriptions.forEach((unsub) => {
        unsub();
    });
}

/**
 * Add subscriptions when the apiClient is created
 */
Events.on(ServerConnections, 'apiclientcreated', (e, newApiClient) => {
    subscriptions.push(subscribeToApiClient(newApiClient));
});

/**
 * Remove subscriptions when the user logs out
 */
Events.on(ServerConnections, 'localusersignedout', () => {
    subscriptions.forEach((unsub) => {
        unsub();
    });
});

/**
 * Remove subscriptions when the page unloads
 */
window.onbeforeunload = () => {
    subscriptions.forEach(unsub => {
        unsub();
    });
};
