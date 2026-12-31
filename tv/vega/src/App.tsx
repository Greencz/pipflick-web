/*
 * PipFlick for the Fire TVs with Vega OS. All there is to see is a web page: first the one in assets/start, which knows which
 * PipFlick to open, and then the page of that server. How they talk to this app stands in src/tvShell/page.ts of the web client.
 */
import { useHideSplashScreenCallback, usePreventHideSplashScreen } from '@amazon-devices/react-native-kepler';
import { WebView } from '@amazon-devices/webview';
import type { WebViewErrorEvent, WebViewMessageEvent, WebViewNavigationEvent } from '@amazon-devices/webview/dist/types/WebViewTypes';
import React, { useCallback, useRef, useState } from 'react';
import { BackHandler, StyleSheet } from 'react-native';

const START = 'file:///pkg/assets/start/index.html';
/** The first screen, but it asks again instead of opening the last PipFlick. */
const CHOOSE = `${START}#servers`;
/** The first screen, but it says that the last PipFlick is gone, and waits for it. */
const GONE = `${START}#gone`;

const isStart = (url: string) => url.startsWith(START);
/** The page of a PipFlick, and nothing that this page loads: the first screen opens it with ?tvapp=vega */
const isServer = (url: string) => /[?&]tvapp=/.test(url);

export const App = () => {
    // Every page gets a view of its own, so nothing of the last one stays and Back never leads into it
    const [page, setPage] = useState({ uri: START, count: 0 });
    const isSplashGone = useRef(false);
    const hideSplash = useHideSplashScreenCallback();
    usePreventHideSplashScreen();

    const open = useCallback((uri: string) => setPage(({ count }) => ({ uri, count: count + 1 })), []);

    const onSeen = useCallback(() => {
        if (isSplashGone.current) return;
        isSplashGone.current = true;
        hideSplash();
    }, [hideSplash]);

    const onMessage = useCallback(({ nativeEvent }: WebViewMessageEvent) => {
        switch (nativeEvent.data) {
            case 'pipflick:ready':
                onSeen();
                break;
            case 'pipflick:servers':
                open(CHOOSE);
                break;
            case 'pipflick:exit':
                BackHandler.exitApp();
        }
    }, [onSeen, open]);

    // An old server does not say when it is ready
    const onLoad = useCallback(({ nativeEvent }: WebViewNavigationEvent) => {
        if (!isStart(nativeEvent.url)) onSeen();
    }, [onSeen]);

    // Vega also tells about every picture and question inside a page that failed, and not which is which
    const onError = useCallback(({ nativeEvent }: WebViewErrorEvent) => {
        if (isServer(nativeEvent.url)) open(GONE);
    }, [open]);

    return (
        <WebView
            key={page.count}
            source={{ uri: page.uri }}
            style={styles.page}
            hasTVPreferredFocus
            domStorageEnabled
            allowSystemKeyEvents
            mediaPlaybackRequiresUserAction={false}
            onMessage={onMessage}
            onLoad={onLoad}
            onError={onError}
        />
    );
};

const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: '#120b1a' }
});
