import { playbackManager } from 'components/playback/playbackmanager';
import Events from 'utils/events';

import { linkStage } from '../watchTogether/links/linkStage';
import { watchTogether } from '../watchTogether/watchTogether';

import { askPhone, listenToWindow, type WindowMode } from './phone';

import './smallWindow.scss';

/** Everything but the picture is gone while this is on the page. */
const SMALL_CLASS = 'inSmallWindow';
/** Players of video sites want to be at least 200 pixels high, so theirs is drawn smaller as a whole. */
const LINK_WIDTH = 640;
/** The size of the picture is known from the first one on. They do not bubble. */
const FILM_EVENTS = [ 'loadedmetadata', 'play', 'pause' ];
const LINK_SHAPE = { width: 16, height: 9 };

/** The player of the page. The one of the app has a small window of its own. */
const getFilmPlayer = () => {
    const player = playbackManager.getCurrentPlayer();
    return player?.id === 'htmlvideoplayer' && playbackManager.isPlayingVideo(player) ? player : undefined;
};

const isPlaying = () => {
    if (linkStage.isOpen()) return !linkStage.getState().isPaused;
    const player = getFilmPlayer();
    return !!player && !playbackManager.paused(player);
};

/** The shape of the picture that would go on in a small window. */
export const getShape = () => {
    if (linkStage.isOpen()) return LINK_SHAPE;
    if (!getFilmPlayer()) return { width: 0, height: 0 };
    const video = document.querySelector<HTMLVideoElement>('video.htmlvideoplayer');
    return video?.videoWidth ? { width: video.videoWidth, height: video.videoHeight } : LINK_SHAPE;
};

const setScale = () => {
    document.documentElement.style.setProperty('--small-window-scale', String(window.innerWidth / LINK_WIDTH));
};

const onWindow = (mode: WindowMode) => {
    const isSmall = mode === 'small';
    document.documentElement.classList.toggle(SMALL_CLASS, isSmall);
    if (isSmall) {
        setScale();
        window.addEventListener('resize', setScale);
        return;
    }
    window.removeEventListener('resize', setScale);
    if (mode !== 'closed') return;
    // Whoever closes the picture stops watching, the others go on
    const player = getFilmPlayer();
    if (linkStage.isOpen()) {
        watchTogether.disconnect();
    } else if (player) {
        Promise.resolve(playbackManager.stop(player)).catch((err: unknown) => {
            console.warn('[Phone] the film did not stop', err);
        });
    }
};

/** Tells the app whether there is a picture to go on with when somebody leaves it. Returns how to stop. */
export const keepWindowInformed = () => {
    let told: string | undefined;
    const tell = () => {
        const picture = { ...getShape(), isPlaying: isPlaying() };
        const text = JSON.stringify(picture);
        if (text === told) return;
        told = text;
        askPhone('picture', picture).catch((err: unknown) => {
            console.debug('[Phone] this app has no small window for the page', err);
        });
    };
    // The film is only gone when everybody has heard that it stopped
    const tellSoon = () => {
        setTimeout(tell, 0);
    };

    const stopListening = listenToWindow(onWindow);
    const stopStage = linkStage.subscribe(tell);
    Events.on(playbackManager, 'playbackstart', tellSoon);
    Events.on(playbackManager, 'playbackstop', tellSoon);
    for (const name of FILM_EVENTS) document.addEventListener(name, tellSoon, true);
    // Also when there is none: the page may be a new one
    tell();
    return () => {
        stopListening();
        stopStage();
        Events.off(playbackManager, 'playbackstart', tellSoon);
        Events.off(playbackManager, 'playbackstop', tellSoon);
        for (const name of FILM_EVENTS) document.removeEventListener(name, tellSoon, true);
    };
};
