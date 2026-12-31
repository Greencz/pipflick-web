/* global window, document, HTMLVideoElement, KeyboardEvent */
/* eslint-disable compat/compat -- an Xbox has the newest WebView2 */
/*
 * Runs in every page of the app for Xbox before the page itself. MainPage.xaml.cs puts a line before it that says what the
 * console and its TV can do: window.PipFlickXbox = { name, hdr10, dolbyVision, uhd }.
 *
 * What the app hears, always as text that starts with "pipflick:" (see also src/tvShell/page.ts):
 *     hello            this file is in the page, so the page hears about the B button
 *     exit, servers    close the app, choose another PipFlick
 *     awake, rest      a film plays, or it does not, so the screen saver may come
 *     picture {...}    the film that comes next, so the TV can switch to its frame rate and to HDR; the app answers when it is done
 *     picture          no more films, back to the usual picture
 *
 * The part for the web client follows Resources/winuwp.js of https://github.com/jellyfin/jellyfin-xbox (GPL-2.0).
 */
(() => {
    'use strict';

    // A trailer inside the page
    if (window !== window.top || !window.chrome || !window.chrome.webview) return;

    const app = window.chrome.webview;
    const tell = message => app.postMessage(`pipflick:${message}`);

    // The B button. The page mostly gets it as a key, and the app always hears of it. It counts once.
    const BACK_KEYS = [ 27, 196 ];
    const SAME_PRESS = 500;
    let pressed = -SAME_PRESS;
    window.addEventListener('keydown', e => {
        if (e.isTrusted && BACK_KEYS.includes(e.keyCode)) pressed = Date.now();
    }, true);
    window.PipFlickBack = () => {
        if (Date.now() - pressed < SAME_PRESS) return;
        (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true
        }));
    };

    // The screen saver
    const known = new WeakSet();
    const playing = new Set();
    const onStill = ({ target }) => {
        if (playing.delete(target) && !playing.size) tell('rest');
    };
    document.addEventListener('playing', ({ target }) => {
        if (!(target instanceof HTMLVideoElement)) return;
        if (!known.has(target)) {
            known.add(target);
            // On the film itself, because it can be out of the page by then
            for (const name of [ 'pause', 'ended', 'emptied', 'error' ]) target.addEventListener(name, onStill);
        }
        playing.add(target);
        if (playing.size === 1) tell('awake');
    }, true);

    tell('hello');

    // The rest is only for the web client of the server
    if (new URLSearchParams(window.location.search).get('tvapp') !== 'xbox') return;

    const { name, hdr10, dolbyVision, uhd } = window.PipFlickXbox;
    const FEATURES = [
        'displaylanguage', 'displaymode', 'exit', 'htmlaudioautoplay', 'htmlvideoautoplay', 'multiserver', 'physicalvolumecontrol',
        'screensaver', 'subtitleappearancesettings', 'subtitleburnsettings', 'targetblank'
    ];

    window.NativeShell = {
        AppHost: {
            init: () => Promise.resolve({ deviceName: name }),
            deviceName: () => name,
            exit: () => tell('exit'),
            getDefaultLayout: () => 'tv',
            supports: feature => FEATURES.includes(feature.toLowerCase()),
            getDeviceProfile: makeProfile => makeProfile({
                supportsHdr10: hdr10,
                supportsDolbyVision: dolbyVision,
                maxVideoWidth: uhd ? 3840 : undefined,
                // WebView2 says that it plays them, but not in pieces
                disableHlsVideoAudioCodecs: [ 'ac3', 'eac3' ]
            })
        },
        selectServer: () => tell('servers'),
        getPlugins: () => [ 'PipFlickXboxPicture' ]
    };

    /** The TV may need long, but nobody should wait for ever. */
    const PICTURE_TIMEOUT = 6000;

    const askForPicture = film => new Promise(resolve => {
        const onDone = e => {
            if (e && e.data !== 'pipflick:picture') return;
            app.removeEventListener('message', onDone);
            resolve();
        };
        app.addEventListener('message', onDone);
        setTimeout(onDone, PICTURE_TIMEOUT);
        tell(`picture ${JSON.stringify(film)}`);
    });

    /** Comes before every film. See runInterceptors in playbackmanager.js */
    class Picture {
        constructor({ events, playbackManager, ServerConnections }) {
            this.name = 'PipFlickXboxPicture';
            this.id = 'PipFlickXboxPicture';
            this.type = 'preplayintercept';
            this.priority = 0;
            this.connections = ServerConnections;
            events.on(playbackManager, 'playbackstop', (e, info) => {
                if (!info || !info.nextMediaType) tell('picture');
            });
            events.on(playbackManager, 'playbackcancelled', () => tell('picture'));
        }

        async intercept({ item, mediaSourceId }) {
            if (!item || item.MediaType !== 'Video') return;
            try {
                let sources = item.MediaSources;
                if (!sources || !sources.length) {
                    const api = this.connections.getApiClient(item.ServerId);
                    sources = (await api.getItem(api.getCurrentUserId(), item.Id)).MediaSources || [];
                }
                const source = sources.find(({ Id }) => Id === mediaSourceId) || sources[0];
                const video = source && (source.MediaStreams || []).find(({ Type }) => Type === 'Video');
                if (!video) return;
                await askForPicture({
                    width: video.Width || 0,
                    height: video.Height || 0,
                    rate: video.AverageFrameRate || video.RealFrameRate || 0,
                    range: video.VideoRangeType || ''
                });
            } catch (err) {
                // The film is worth more than the right picture
                console.warn('[Xbox] the picture stays as it is', err);
            }
        }
    }

    window.PipFlickXboxPicture = () => Promise.resolve(Picture);
})();
/* eslint-enable compat/compat */
