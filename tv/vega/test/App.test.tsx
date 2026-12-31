import { act, render } from '@testing-library/react-native';
import React from 'react';

import { App } from '../src/App';

const mockHideSplash = jest.fn();
const mockExit = jest.fn();

// What Amazon packs is only the outline of these, the rest is on the TV
jest.mock('@amazon-devices/webview', () => ({ WebView: 'WebView' }));
jest.mock('@amazon-devices/react-native-kepler', () => ({
    BackHandler: { exitApp: () => mockExit() },
    StyleSheet: { create: (styles: object) => styles },
    usePreventHideSplashScreen: jest.fn(),
    useHideSplashScreenCallback: () => mockHideSplash
}));

const START = 'file:///pkg/assets/start/index.html';
const SERVER = 'http://films.example.com/web/index.html?tvapp=vega';

const start = () => {
    const { UNSAFE_getByType } = render(<App />);
    const getPage = () => UNSAFE_getByType('WebView' as never);
    const emit = (name: string, nativeEvent: object) => act(() => getPage().props[name]({ nativeEvent }));
    return {
        getAddress: () => getPage().props.source.uri,
        say: (data: string) => emit('onMessage', { data }),
        emit
    };
};

describe('App', () => {
    beforeEach(() => jest.clearAllMocks());

    it('starts with the first screen', () => {
        expect(start().getAddress()).toBe(START);
    });

    it('takes the splash away once, when there is something to see', () => {
        const { emit, say } = start();
        emit('onLoad', { url: START });
        expect(mockHideSplash).not.toHaveBeenCalled();
        say('pipflick:ready');
        say('pipflick:ready');
        expect(mockHideSplash).toHaveBeenCalledTimes(1);
    });

    it('takes the splash away for a server that says nothing', () => {
        start().emit('onLoad', { url: SERVER });
        expect(mockHideSplash).toHaveBeenCalledTimes(1);
    });

    it('closes when the page wants it, and for nothing else', () => {
        const { say } = start();
        say('exit');
        expect(mockExit).not.toHaveBeenCalled();
        say('pipflick:exit');
        expect(mockExit).toHaveBeenCalledTimes(1);
    });

    it('asks again when somebody wants another PipFlick', () => {
        const { getAddress, say } = start();
        say('pipflick:servers');
        expect(getAddress()).toBe(`${START}#servers`);
    });

    it('goes back to the first screen when a server is gone, but not in circles', () => {
        const { emit, getAddress, say } = start();
        say('pipflick:servers');
        emit('onError', { url: `${START}#servers` });
        expect(getAddress()).toBe(`${START}#servers`);
        emit('onError', { url: SERVER });
        expect(getAddress()).toBe(`${START}#gone`);
    });

    it('stays when only something inside a page fails', () => {
        const { emit, getAddress } = start();
        emit('onError', { url: 'http://films.example.com/System/Info/Public' });
        expect(getAddress()).toBe(START);
    });
});
