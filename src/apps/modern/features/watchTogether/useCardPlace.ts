import { type RefObject, useEffect, useState } from 'react';

import { isTextField } from 'scripts/keyboardNavigation';

const LOOK_EVERY = 300;
/** Free room between a field and a card. */
const GAP = 24;

interface CardPlace {
    /** Pixels at the bottom that the keyboard of a phone covers. */
    keyboard: number
    /** Pixels the page is moved up by it. */
    offset: number
    /** The field somebody writes in is where the cards would be. */
    isFieldBelow: boolean
}

const AT_REST: CardPlace = { keyboard: 0, offset: 0, isFieldBelow: false };

/** Finds a place for cards at the bottom of the page where somebody who writes sees them, and what they write too. */
export const useCardPlace = (cards: RefObject<HTMLElement | null>) => {
    const [ place, setPlace ] = useState(AT_REST);
    useEffect(() => {
        const look = () => {
            const view = window.visualViewport;
            const offset = Math.round(view?.offsetTop ?? 0);
            // A page that was made larger with two fingers has no keyboard
            const keyboard = view && view.scale < 1.05 ? Math.max(Math.round(window.innerHeight - view.height - offset), 0) : 0;
            const active = document.activeElement;
            const field = active && isTextField(active) ? active.getBoundingClientRect() : undefined;
            const own = cards.current?.getBoundingClientRect();
            const isFieldBelow = !!field && !!own
                && field.right > own.left && field.left < own.right
                && field.bottom > window.innerHeight - keyboard - own.height - GAP * 2
                && field.top < window.innerHeight - keyboard;
            setPlace(old => (
                old.keyboard === keyboard && old.offset === offset && old.isFieldBelow === isFieldBelow ? old : { keyboard, offset, isFieldBelow }
            ));
        };
        look();
        const timer = setInterval(look, LOOK_EVERY);
        return () => clearInterval(timer);
    }, [ cards ]);
    return place;
};
