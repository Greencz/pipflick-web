/* global window */
/* Comes before the web client inside the app for Samsung, see tv/build.mjs. */
(() => {
    'use strict';

    // The page belongs to the app and not to the server, see src/tvShell/page.ts
    window.PipFlickPacked = '1';
    // It asks before it closes
    window.appMode = 'tizen';

    // Without this the TV keeps the buttons for itself
    const keys = [ 'MediaPlay', 'MediaPause', 'MediaPlayPause', 'MediaStop', 'MediaRewind', 'MediaFastForward', 'MediaTrackPrevious', 'MediaTrackNext' ];
    if (window.tizen && window.tizen.tvinputdevice) {
        keys.forEach(key => {
            try {
                window.tizen.tvinputdevice.registerKey(key);
            } catch (err) {
                console.warn(`[Samsung] no key ${key}`, err);
            }
        });
    }
})();
