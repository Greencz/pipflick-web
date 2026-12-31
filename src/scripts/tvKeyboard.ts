import layoutManager from 'components/layoutManager';

import browser from './browser';
import { getKeyName } from './keyboardNavigation';

/*
 * The keyboard of a TV covers half of the picture, and with it the code to write with the phone.
 * So it waits: a field that was only reached with the arrows rests, and OK opens the keyboard.
 * A Fire TV with Vega does the same by itself. It keeps OK on a field for itself, so a field that rests would never wake up there.
 */

const RESTS = 'data-rests';

/** The ones that are written with a keyboard. A date and a time bring something of their own. */
const WRITTEN = [ 'text', 'search', 'url', 'email', 'password', 'tel', 'number' ];

const isField = (element: unknown): element is HTMLInputElement | HTMLTextAreaElement => (
    (element instanceof HTMLTextAreaElement || (element instanceof HTMLInputElement && WRITTEN.includes(element.type))) && !element.readOnly
);

const rest = (field: HTMLElement) => {
    if (browser.vega || field.hasAttribute(RESTS)) return;
    field.setAttribute(RESTS, field.getAttribute('inputmode') ?? '');
    field.setAttribute('inputmode', 'none');
};

const wake = (field: HTMLElement) => {
    const mode = field.getAttribute(RESTS);
    if (mode === null) return false;
    field.removeAttribute(RESTS);
    if (mode) field.setAttribute('inputmode', mode);
    else field.removeAttribute('inputmode');
    return true;
};

/** Set while the field is left and entered again, which is what brings the keyboard. */
let isEntering = false;

const enterAgain = (field: HTMLElement) => {
    isEntering = true;
    field.blur();
    field.focus({ preventScroll: true });
    isEntering = false;
};

const onFocusIn = (e: FocusEvent) => {
    if (layoutManager.tv && !isEntering && isField(e.target)) rest(e.target);
};

const onFocusOut = (e: FocusEvent) => {
    if (!isEntering && isField(e.target)) wake(e.target);
};

/** Sent or searched, so the keyboard makes room for what comes of it. A new line in a longer text is neither. */
const onSent = (e: KeyboardEvent, field: HTMLElement) => {
    setTimeout(() => {
        if (document.activeElement !== field || !(field instanceof HTMLInputElement || e.defaultPrevented)) return;
        rest(field);
        // A field that has the focus already does not send its keyboard away
        window.NativeShell?.hideKeyboard?.();
    });
};

/** A on the gamepad of an Xbox has a name of its own. */
const OK_KEYS = [ 'Enter', 'GamepadA' ];

const onKeyDown = (e: KeyboardEvent) => {
    if (!layoutManager.tv || e.repeat || !OK_KEYS.includes(getKeyName(e)) || !isField(e.target)) return;
    if (!wake(e.target)) {
        onSent(e, e.target);
        return;
    }
    // A field with a list below opens that too
    if (e.target.getAttribute('role') !== 'combobox') {
        e.preventDefault();
        e.stopImmediatePropagation();
    }
    enterAgain(e.target);
};

/** Somebody writes with a real keyboard, so OK is theirs. */
const onInput = (e: Event) => {
    if (e.isTrusted && isField(e.target)) wake(e.target);
};

/** The keyboard went away and left its place to the page again. */
let height = window.innerHeight;
const onResize = () => {
    const hasGrown = window.innerHeight > height;
    height = window.innerHeight;
    if (layoutManager.tv && hasGrown && isField(document.activeElement)) rest(document.activeElement);
};

/**
 * The keyboard of Vega says "Go" with an Enter that no form sends itself for: its keypress is empty, and a browser waits for one
 * with a character. So this does what the browser would do. The Enter that still waits for its character is here.
 */
let unsent: KeyboardEvent | undefined;

const onVegaDown = (e: KeyboardEvent) => {
    unsent = getKeyName(e) === 'Enter' && e.target instanceof HTMLInputElement ? e : undefined;
};

const onVegaPress = (e: KeyboardEvent) => {
    if (e.charCode) unsent = undefined;
};

const onVegaUp = (e: KeyboardEvent) => {
    const form = unsent && !unsent.defaultPrevented && e.target === unsent.target && (e.target as HTMLInputElement).form;
    unsent = undefined;
    if (!form) return;
    const button = form.querySelector<HTMLElement>('[type="submit"], button:not([type])');
    if (button) button.click();
    else form.requestSubmit();
};

/** Has to come before every other listener for keys, or OK would send what is not written yet. */
export const enableTvKeyboard = () => {
    window.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('focusout', onFocusOut, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('input', onInput, true);
    window.addEventListener('resize', onResize);
    if (!browser.vega) return;
    window.addEventListener('keydown', onVegaDown, true);
    window.addEventListener('keypress', onVegaPress, true);
    window.addEventListener('keyup', onVegaUp, true);
};
