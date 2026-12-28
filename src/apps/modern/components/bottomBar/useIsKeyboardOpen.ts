import { useEffect, useState } from 'react';

/** The keyboard of a phone takes at least this much of the height. */
const KEYBOARD_SHARE = 0.25;

/** Whether the keyboard on the screen is open. It makes the page shorter without making it narrower. */
export const useIsKeyboardOpen = () => {
    const [ isOpen, setIsOpen ] = useState(false);

    useEffect(() => {
        let width = window.innerWidth;
        let height = window.innerHeight;
        const onResize = () => {
            // Turned around, so it starts again
            if (window.innerWidth !== width) {
                width = window.innerWidth;
                height = window.innerHeight;
            }
            height = Math.max(height, window.innerHeight);
            setIsOpen(window.innerHeight < height * (1 - KEYBOARD_SHARE));
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    return isOpen;
};
