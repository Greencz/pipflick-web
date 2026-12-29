import { type RefObject, useEffect } from 'react';

const BOTTOM = '--look-bottom';
const SIDE = '--look-side';

/** While somebody changes the look, the film and its subtitles make room for the window, so that the effect is visible. */
export const useLookRoom = (panel: RefObject<HTMLElement | null>, isOn: boolean) => {
    useEffect(() => {
        const element = panel.current;
        if (!isOn || !element) return;
        const { style } = document.documentElement;

        const measure = () => {
            const { left, top, width } = element.getBoundingClientRect();
            // It takes the whole width of a phone, and stands on the right elsewhere
            const isBelow = width > window.innerWidth * 0.8;
            style.setProperty(BOTTOM, isBelow ? `${Math.round(window.innerHeight - top)}px` : '0px');
            style.setProperty(SIDE, isBelow ? '0px' : `${Math.round(window.innerWidth - left)}px`);
        };
        // eslint-disable-next-line compat/compat -- without it the first height is kept
        const observer = window.ResizeObserver ? new ResizeObserver(measure) : null;
        observer?.observe(element);
        window.addEventListener('resize', measure);
        measure();
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', measure);
            style.removeProperty(BOTTOM);
            style.removeProperty(SIDE);
        };
    }, [ isOn, panel ]);
};
