/* What differs between the TVs. Which one it is stands in __TV_KIND__ when the app is packed, see tv/build.mjs. */

declare const __TV_KIND__: 'lg' | 'vega' | 'xbox';

export const KIND = __TV_KIND__;

interface Found {
    Id: string
    Name: string
    /** What the server thinks its address is, which can be one that nobody else reaches, and the one it answered from. */
    Addresses: string[]
}

interface LunaBridge {
    onservicecallback: (answer: string) => void
    call: (address: string, details: string) => void
}

interface TvWindow {
    webOSSystem?: { platformBack?: () => void }
    PalmSystem?: { platformBack?: () => void }
    PalmServiceBridge?: new () => LunaBridge
    WebOSServiceBridge?: new () => LunaBridge
    ReactNativeWebView?: { postMessage: (message: string) => void }
    chrome?: { webview?: { postMessage: (message: string) => void } }
}

const tv = window as unknown as TvWindow;

/** A page cannot ask the whole network, so a small program inside the app for LG does. */
const FINDER = 'luna://io.github.greencz.pipflick.finder/find';
const FIND_TIME = 6000;

/** Closes the app. LG goes back to where somebody came from. */
export const exit = () => {
    const system = tv.webOSSystem ?? tv.PalmSystem;
    if (system?.platformBack) system.platformBack();
    else if (tv.ReactNativeWebView) tv.ReactNativeWebView.postMessage('pipflick:exit');
    else if (tv.chrome?.webview) tv.chrome.webview.postMessage('pipflick:exit');
    else window.close();
};

/** Tells about every PipFlick in the same home, as soon as it answers. Ends when no more are expected. */
export const findNearby = (onFound: (found: Found) => void) => new Promise<void>(resolve => {
    const Bridge = tv.WebOSServiceBridge ?? tv.PalmServiceBridge;
    if (!Bridge) {
        resolve();
        return;
    }
    const bridge = new Bridge();
    const timer = setTimeout(resolve, FIND_TIME);
    bridge.onservicecallback = answer => {
        const { server, isDone, returnValue } = JSON.parse(answer) as { server?: Found, isDone?: boolean, returnValue?: boolean };
        if (server) onFound(server);
        if (isDone || returnValue === false) {
            clearTimeout(timer);
            resolve();
        }
    };
    bridge.call(FINDER, JSON.stringify({ subscribe: true }));
});
