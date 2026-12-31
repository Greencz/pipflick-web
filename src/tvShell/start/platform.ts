/* What differs between the TVs. Which one it is stands in __TV_KIND__ when the app is packed, see tv/build.mjs. */

import { MESSAGE_START } from '../page';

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
    chrome?: { webview?: {
        postMessage: (message: string) => void
        addEventListener: (type: 'message', listener: (e: { data: unknown }) => void) => void
    } }
}

const tv = window as unknown as TvWindow;

/** A page cannot ask the whole network, so a small program inside the app for LG does. */
const FINDER = 'luna://io.github.greencz.pipflick.finder/find';
const FIND_TIME = 6000;

/** Nothing in the apps for Xbox and Vega looks around the home yet. See tv/README.md. */
export const canFind = KIND === 'lg';

/**
 * These apps show one page at a time: this one, or the PipFlick itself. The secure page of the Xbox may not have one without https
 * inside. On Vega the keyboard can write into a page inside another page, but it cannot delete in it.
 */
export const isOnePage = KIND !== 'lg';

/** Somebody waits, but a disk that slept needs a moment too. */
const LOAD_TIMEOUT = 8000;

/** Whether there is an app around this page that hears it. LG has none. */
const tellApp = (wish: 'ready' | 'exit') => {
    const port = tv.ReactNativeWebView ?? tv.chrome?.webview;
    port?.postMessage(MESSAGE_START + wish);
    return !!port;
};

/** There is something to see, so the app can take away the picture it starts with. */
export const showApp = () => {
    tellApp('ready');
};

/** Closes the app. LG goes back to where somebody came from. */
export const exit = () => {
    const system = tv.webOSSystem ?? tv.PalmSystem;
    if (system?.platformBack) system.platformBack();
    else if (!tellApp('exit')) window.close();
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

const waiting = new Map<string, (text?: string) => void>();

/** A page of the app for Xbox may not ask a server without https, so the app does. It answers with the same id. */
const loadWithApp = (url: string) => new Promise<string | undefined>(resolve => {
    const app = tv.chrome?.webview;
    if (!app) {
        resolve(undefined);
        return;
    }
    if (!waiting.size) {
        app.addEventListener('message', ({ data }) => {
            const { id, text } = data as { id?: string, text?: string };
            if (id) waiting.get(id)?.(text ?? undefined);
        });
    }
    const id = String(waiting.size + 1);
    waiting.set(id, resolve);
    app.postMessage(`pipflick:load ${JSON.stringify({ id, url })}`);
});

const loadHere = (url: string) => new Promise<string | undefined>(resolve => {
    const request = new XMLHttpRequest();
    request.open('GET', url);
    request.timeout = LOAD_TIMEOUT;
    request.onload = () => resolve(request.status === 200 ? request.responseText : undefined);
    request.onerror = request.ontimeout = () => resolve(undefined);
    request.send();
});

/** What stands at an address, or nothing. */
export const load = KIND === 'xbox' ? loadWithApp : loadHere;
