import layoutManager from 'components/layoutManager';

import { isTextField } from './keyboardNavigation';

/*
 * The letters of the player are for somebody who only watches. While a panel to write in is open beside the film,
 * they belong to the panel, wherever the focus is: a letter that pauses, jumps or mutes does so for everybody.
 *
 * `data-own-letters` marks such a panel as long as it is open.
 * `data-takes-letters` marks the field that gets them, so nobody has to click into it first. Without one they do nothing.
 * Space and the arrows stay with the film until somebody writes.
 */
const PANEL = '[data-own-letters]';
const FIELD = '[data-takes-letters]';
/** What lies over the page. Nothing below it gets keys. */
const WINDOW = '.MuiModal-root:not(.MuiModal-hidden), .dialogContainer .dialog.opened';

const isShown = (element: Element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';

const isFree = (element: Element) => isShown(element) && !(element as HTMLInputElement).disabled;

const findShown = (selector: string, from: ParentNode, isGood = isShown) => [ ...from.querySelectorAll<HTMLElement>(selector) ].filter(isGood);

/** What writes something. Space is left out, because it plays and pauses. */
const isLetter = ({ key }: KeyboardEvent) => (
    (key.length === 1 && key !== ' ')
    // The first half of a letter like ř, and keyboards that put letters together
    || key === 'Dead' || key === 'Process'
);

const isPaste = (e: KeyboardEvent) => (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v';

/**
 * Finds out whose a letter is.
 *
 * @param target - Element that received the key.
 * @returns The field that gets it, _null_ when it does nothing, _undefined_ when the page may have it.
 */
export const findLetterField = (target: Element | null): HTMLElement | null | undefined => {
    if (target && (isTextField(target) || target.tagName === 'SELECT')) return;

    const windows = findShown(WINDOW, document);
    // The windows look after their own keys. This only helps to write in them
    if (windows.length) return findShown(FIELD, windows[windows.length - 1], isFree)[0];

    const near = target?.closest('[data-own-keys]');
    const nearField = near && findShown(FIELD, near, isFree)[0];
    if (nearField) return nearField;

    const panels = findShown(PANEL, document);
    if (!panels.length) return;
    return panels.flatMap(panel => findShown(FIELD, panel, isFree))[0] ?? null;
};

/** Goes on behind what is there already. */
export const focusAtEnd = (field: HTMLElement) => {
    field.focus({ preventScroll: true });
    const { value } = field as HTMLTextAreaElement;
    (field as HTMLTextAreaElement).setSelectionRange?.(value.length, value.length);
};

const onKeyDown = (e: KeyboardEvent) => {
    // A remote control has no letters, and a field would open the keyboard on the screen
    if (e.defaultPrevented || layoutManager.tv) return;
    const isPasting = isPaste(e);
    // AltGr writes too, and looks like Ctrl and Alt on Windows
    const isModified = (e.ctrlKey || e.altKey || e.metaKey) && !e.getModifierState('AltGraph');
    if (!isPasting && (isModified || !isLetter(e))) return;

    const field = findLetterField(e.target instanceof Element ? e.target : null);
    if (field === undefined) return;
    if (field) {
        // The browser writes the letter into whatever has the focus after this
        focusAtEnd(field);
    }
    if (!isPasting) e.stopImmediatePropagation();
};

/** Has to come before every other listener for keys. */
export const enableLetterKeys = () => {
    window.addEventListener('keydown', onKeyDown, true);
};
