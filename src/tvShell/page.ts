/*
 * PipFlick as an app on a TV. LG, the Fire TVs with Vega and the Xbox show this page inside a small app that only knows which
 * PipFlick to open. Samsung wants the whole page inside the app. The app says which one it is behind the ? of the address.
 * This page asks it for the two things that only the app can do: to close it, and to go back to the choice of the PipFlick.
 */

type Wish = 'ready' | 'exit' | 'servers';

interface Port {
    postMessage: (message: string) => void
}

type ShellWindow = { PipFlickPacked?: string, ReactNativeWebView?: Port, chrome?: { webview?: Port } };

/** What stands before every message, so nobody else feels meant by it. */
export const MESSAGE_START = 'pipflick:';
export const APP_PARAM = 'tvapp';

/** The app around this page: lg, vega or xbox. */
export const getShell = () => new URLSearchParams(window.location.search).get(APP_PARAM) ?? undefined;

/** The page lies in the app itself, so it can be of another version than the server. */
export const isPacked = () => !!(window as ShellWindow).PipFlickPacked;

/** Whether there is an app that hears it. */
export const askShell = (wish: Wish) => {
    if (!getShell()) return false;
    const message = MESSAGE_START + wish;
    const { ReactNativeWebView, chrome } = window as ShellWindow;
    // The app is on the TV itself and has no address of its own, and none of this is a secret
    // eslint-disable-next-line sonarjs/post-message
    if (window.parent !== window) window.parent.postMessage(message, '*');
    else if (ReactNativeWebView) ReactNativeWebView.postMessage(message);
    else if (chrome?.webview) chrome.webview.postMessage(message);
    else return false;
    return true;
};
