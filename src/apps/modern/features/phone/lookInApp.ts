import { type SubtitleLook } from 'components/subtitleLook/subtitleLook';
import { subtitleLookStore } from 'components/subtitleLook/subtitleLookStore';

import { askPhone } from './phone';

/** Sliders change the look many times a second. */
const TELL_DELAY = 300;

/** Films that are on the phone play in the app itself, also without the server, so it has to know the look before. */
export const keepLookInformed = () => {
    let told: SubtitleLook | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tell = () => {
        const { look } = subtitleLookStore.getState();
        if (look === told) return;
        told = look;
        askPhone('subtitleLook', { look }).catch((err: unknown) => {
            // An older app does not know the question
            console.warn('[Phone] the app did not take the look of the subtitles', err);
        });
    };
    const tellSoon = () => {
        clearTimeout(timer);
        timer = setTimeout(tell, TELL_DELAY);
    };

    const stop = subtitleLookStore.subscribe(tellSoon);
    tell();
    void subtitleLookStore.refresh();
    return () => {
        clearTimeout(timer);
        stop();
    };
};
