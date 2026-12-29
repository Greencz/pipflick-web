import layoutManager from 'components/layoutManager';

import { hasOwnKeys, isTextField } from './keyboardNavigation';
import { findLetterField, focusAtEnd } from './letterKeys';

/*
 * Knows whether somebody is writing, on any page and in any field. Two things depend on it:
 * 1. Nothing opens by itself over somebody who writes. `isWriting` answers that.
 * 2. Keys that were begun in a field never become shortcuts of a player, however it came to open.
 *    A film can still open in the middle of a word, for example when its page was on its way already.
 */

/** Milliseconds a field that somebody went to counts as about to be written in. */
const ABOUT_TO_WRITE = 10000;
/** Whoever left the field this long ago, and did nothing more around it, has finished. */
const FINISHED_AFTER = 4000;
/** After this long without a key, the next one is meant for the player. */
const QUIET = 1500;
/** A press on a button of ours this long ago is why the player opens. */
const ASKED_WITHIN = 15000;

/** What belongs together. Whoever goes on there has not finished. */
const FORM = 'form, .dialog, [role=dialog], [data-own-keys]';
/** The pages that show a film or an address. */
const PLAYER_PATHS = /^#\/(video|watch)\b/;

let field: HTMLElement | undefined;
let form: Element | null | undefined;
/** Something in the field was written there, and not sent yet. */
let isUnfinished = false;
let focusedAt = -Infinity;
let activeAt = -Infinity;
/** The last key that belongs to a text. A click, Tab or Escape ends it. */
let keyAt = -Infinity;
let askedAt = -Infinity;
/** The keys belong to a panel beside the film, which may come back with the next film. */
let isPanelField = false;
const swallowed = new Set<string>();

const isOpenField = (element: unknown): element is HTMLInputElement => (
    element instanceof HTMLElement && isTextField(element) && !(element as HTMLInputElement).readOnly
);

export const isAtPlayer = () => PLAYER_PATHS.test(window.location.hash);

/** Whether somebody is writing, or did a moment ago. Nothing may open over that by itself. */
export const isWriting = () => {
    const now = performance.now();
    const active = document.activeElement;
    if (isOpenField(active) && active === field) {
        if (isUnfinished && (active.value ?? active.textContent)) return true;
        if (now - focusedAt < ABOUT_TO_WRITE) return true;
    }
    return now - activeAt < FINISHED_AFTER;
};

/** Somebody pressed what opens the player, so what they wrote before is done. */
export const finishWriting = () => {
    isUnfinished = false;
    focusedAt = -Infinity;
    activeAt = -Infinity;
    keyAt = -Infinity;
    askedAt = performance.now();
};

/** A player opens. Unless somebody here asked for it, its keys wait until the keyboard was quiet for a moment. */
export const quietKeys = () => {
    const now = performance.now();
    if (now - askedAt > ASKED_WITHIN) keyAt = Math.max(keyAt, now);
};

const noteText = (target: HTMLElement, at: number) => {
    field = target;
    form = target.closest(FORM);
    isPanelField = !!target.closest('[data-own-letters]');
    isUnfinished = true;
    activeAt = at;
    keyAt = at;
};

/** Sent, but the next words often follow at once. */
const noteSent = (at: number) => {
    isUnfinished = false;
    focusedAt = Math.min(focusedAt, at - ABOUT_TO_WRITE);
    activeAt = at;
};

/** Keys that never write or edit anything. The browser, the remote control and the way out keep theirs. */
const isOtherKey = ({ key }: KeyboardEvent) => (
    [ 'Tab', 'Escape', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock' ].includes(key) || /^(F\d+|Media.*|Audio.*|Browser.*)$/.test(key)
);

const isShortcut = (e: KeyboardEvent) => (e.ctrlKey || e.altKey || e.metaKey) && !e.getModifierState('AltGraph');

const onFieldKey = (e: KeyboardEvent, target: HTMLElement) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        // It can be the last key before the film
        keyAt = e.timeStamp;
        noteSent(e.timeStamp);
    } else if (!isOtherKey(e) && !isShortcut(e)) {
        noteText(target, e.timeStamp);
    }
};

const onKeyDown = (e: KeyboardEvent) => {
    // A remote control has no letters
    if (layoutManager.tv) return;
    if (e.key === 'Tab' || e.key === 'Escape') {
        keyAt = -Infinity;
        return;
    }
    if (isOpenField(e.target)) {
        onFieldKey(e, e.target);
        return;
    }
    // The time of the key and not of now: while a player opens, the browser hands them over late
    if (e.timeStamp - keyAt > QUIET || isOtherKey(e) || isShortcut(e) || !isAtPlayer()) return;

    const target = e.target instanceof Element ? e.target : null;
    if (target && hasOwnKeys(target)) return;
    keyAt = e.timeStamp;
    const next = isPanelField ? findLetterField(target) : undefined;
    e.stopImmediatePropagation();
    if (next) {
        // The panel moved to the next film with somebody writing in it. The browser puts the letter there
        focusAtEnd(next);
        return;
    }
    e.preventDefault();
    swallowed.add(e.code);
};

/** Firefox presses a button when Space comes up again. */
const onKeyUp = (e: KeyboardEvent) => {
    if (!swallowed.delete(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
};

/** The keyboard of a phone does not always tell its keys. */
const onInput = (e: Event) => {
    if (e.isTrusted && isOpenField(e.target)) noteText(e.target, e.timeStamp);
};

const onFocus = (e: FocusEvent) => {
    if (!isOpenField(e.target)) return;
    if (e.target !== field) isUnfinished = false;
    field = e.target;
    form = e.target.closest(FORM);
    focusedAt = e.timeStamp;
};

const onPointerDown = (e: Event) => {
    keyAt = -Infinity;
    if (form && e.target instanceof Node && form.contains(e.target) && isWriting()) activeAt = e.timeStamp;
};

/** Has to come before every other listener for keys. */
export const enableWriting = () => {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('input', onInput, true);
    window.addEventListener('focusin', onFocus, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('submit', e => noteSent(e.timeStamp), true);
};
