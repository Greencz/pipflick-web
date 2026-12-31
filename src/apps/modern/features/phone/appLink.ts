/** The page that says how to get the app. */
export const APP_PATH = '/phone';
/** Behind it, when a link found no app on the phone. */
export const MISSING_PARAM = 'missing';

/** Another page of PipFlick, at the address that is open here. */
export const getPageAddress = (page: string, path: string) => `${page.split('#')[0]}#${path}`;

/** The server of this page, as somebody types it with the remote control of a TV. */
export const getTypedAddress = (page: string, path = '') => (
    `${page.split(/[?#]/)[0].replace(/\/web\/[^/]*$/, '')}${path}`.replace(/^http:\/\//, '')
);
/** Where the server gives the Android app under a name that is short enough to type. */
export const TYPED_APP_PATH = '/app.apk';

/**
 * An address that opens a page in the app, whatever server it belongs to. Android browsers understand it. Without the app they
 * open the page that says how to get it.
 */
export const getAppLink = (page: string, packageName: string) => {
    const missing = getPageAddress(page, `${APP_PATH}?${MISSING_PARAM}=1`);
    return `intent://open?link=${encodeURIComponent(page)}#Intent;scheme=pipflick;package=${packageName};S.browser_fallback_url=${encodeURIComponent(missing)};end`;
};
