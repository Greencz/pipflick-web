import { type RefObject, useEffect } from 'react';

/** Keeps something at the bottom of the screen above the keyboard of a phone, which would lie over it. */
export const useKeyboardSpace = (element: RefObject<HTMLElement | null>, isActive: boolean) => {
    useEffect(() => {
        const view = window.visualViewport;
        const { current } = element;
        if (!isActive || !view || !current) return;

        const look = () => {
            // A page that was made larger with two fingers has no keyboard
            const space = view.scale < 1.05 ? Math.max(Math.round(window.innerHeight - view.height - view.offsetTop), 0) : 0;
            current.style.setProperty('--keyboard', `${space}px`);
            current.classList.toggle('subtitlesPanel-withKeyboard', space > 0);
        };
        look();
        view.addEventListener('resize', look);
        view.addEventListener('scroll', look);
        return () => {
            view.removeEventListener('resize', look);
            view.removeEventListener('scroll', look);
            current.style.removeProperty('--keyboard');
            current.classList.remove('subtitlesPanel-withKeyboard');
        };
    }, [ element, isActive ]);
};
