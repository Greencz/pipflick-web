import layoutManager from 'components/layoutManager';

import { hasOwnKeys, isTextField } from './keyboardNavigation';
import { bringText, enableKeptText, keepText } from './keptText';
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
/** Text that nobody touched for this long was left behind. */
const LEFT_ALONE = 30000;
/** After this long without a key, the next one is meant for the player. */
const QUIET = 1500;
/** Nobody goes on writing blindly this long after the first key over a film. */
const LONGEST_RUN = 10000;
/** Pressed this often one after the other, a key is meant for the player. */
const SAME_KEY = 3;
/** A film needs up to this long to make room for a link, or the other way round. */
const PAGE_CHANGES = 3000;
/** Whoever watched this long knows that the page is gone. */
const NOTICED_AFTER = 60000;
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
/** The last key, tap or scroll anywhere. */
let actAt = -Infinity;
/** A player opened by itself over a field: when, and the keys over it until now. A click, Tab or Escape ends it. */
let interruptedAt = -Infinity;
/** The last key in a field. The word can go on although the field is gone. */
let textAt = -Infinity;
/** Somebody went to the field and did not leave it. The page can take it away under them. */
let isInField = false;
let run: { startedAt: number, lastAt: number, code: string, count: number } | undefined;
let askedAt = -Infinity;
/** The keys belong to a panel beside the film, which may come back with the next film. */
let isPanelField = false;
const swallowed = new Set<string>();

const isOpenField = (element: unknown): element is HTMLInputElement => (
    element instanceof HTMLElement && isTextField(element) && !(element as HTMLInputElement).readOnly
);

const getText = (element: HTMLElement) => (element as HTMLInputElement).value ?? element.textContent ?? '';

export const isAtPlayer = () => PLAYER_PATHS.test(window.location.hash);

/** Whether somebody is writing, or did a moment ago. Nothing may open over that by itself. */
export const isWriting = () => {
    const now = performance.now();
    const active = document.activeElement;
    if (isOpenField(active) && active === field) {
        if (isUnfinished && getText(active) && now - actAt < LEFT_ALONE) return true;
        if (now - focusedAt < ABOUT_TO_WRITE) return true;
    }
    return now - activeAt < FINISHED_AFTER;
};

const forgetInterruption = () => {
    interruptedAt = -Infinity;
    textAt = -Infinity;
    run = undefined;
};

/** Somebody pressed what opens the player, so what they wrote before is done. */
export const finishWriting = () => {
    isUnfinished = false;
    focusedAt = -Infinity;
    activeAt = -Infinity;
    forgetInterruption();
    askedAt = performance.now();
};

/**
 * A player opens. Whoever was in a field and did not ask for it may go on writing without looking,
 * so their first keys are no shortcuts. For everybody else they work at once.
 */
export const quietKeys = () => {
    const now = performance.now();
    if (field && isInField) keepText(field);
    if (now - askedAt <= ASKED_WITHIN || !isInField) return;
    interruptedAt = now;
    run = undefined;
};

/** Whether a key still belongs to the text that a player interrupted. */
const isBlind = ({ timeStamp, code, repeat }: KeyboardEvent) => {
    const isGoingOn = run ? timeStamp - run.lastAt <= QUIET : timeStamp - textAt <= QUIET || timeStamp - interruptedAt <= NOTICED_AFTER;
    if (!isGoingOn) return false;
    run ??= { startedAt: timeStamp, lastAt: timeStamp, code, count: 0 };
    if (!repeat) run.count = run.code === code ? run.count + 1 : 1;
    run.code = code;
    run.lastAt = timeStamp;
    return run.count < SAME_KEY && timeStamp - run.startedAt < LONGEST_RUN;
};

const noteText = (target: HTMLElement, at: number) => {
    field = target;
    form = target.closest(FORM);
    isPanelField = !!target.closest('[data-own-letters]');
    isUnfinished = true;
    isInField = true;
    activeAt = at;
    textAt = at;
    run = undefined;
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
        textAt = e.timeStamp;
        noteSent(e.timeStamp);
    } else if (!isOtherKey(e) && !isShortcut(e)) {
        noteText(target, e.timeStamp);
    }
};

const onKeyDown = (e: KeyboardEvent) => {
    // A remote control has no letters
    if (layoutManager.tv) return;
    actAt = e.timeStamp;
    if (e.key === 'Tab' || e.key === 'Escape') {
        forgetInterruption();
        return;
    }
    if (isOpenField(e.target)) {
        onFieldKey(e, e.target);
        return;
    }
    // The time of the key and not of now: while a player opens, the browser hands them over late
    if (isOtherKey(e) || isShortcut(e) || !isAtPlayer()) return;

    const target = e.target instanceof Element ? e.target : null;
    if (target && hasOwnKeys(target)) return;
    if (!isBlind(e)) {
        forgetInterruption();
        return;
    }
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
    if (!e.isTrusted || !isOpenField(e.target)) return;
    actAt = e.timeStamp;
    noteText(e.target, e.timeStamp);
};

const onFocus = (e: FocusEvent) => {
    if (!isOpenField(e.target)) return;
    actAt = e.timeStamp;
    bringText(e.target);
    if (e.target !== field) isUnfinished = false;
    field = e.target;
    form = e.target.closest(FORM);
    focusedAt = e.timeStamp;
    isInField = true;
};

const onBlur = (e: FocusEvent) => {
    // Also told when the page takes the field away, and then nobody left it
    if (!isOpenField(e.target) || !field?.isSameNode(e.target)) return;
    setTimeout(() => {
        if (field?.isConnected && document.activeElement !== field) isInField = false;
    });
};

/** Another page took the field away, and no player came in its place. */
const onPage = () => {
    setTimeout(() => {
        if (!field?.isConnected) isInField = false;
    }, PAGE_CHANGES);
};

const onPointerDown = (e: Event) => {
    actAt = e.timeStamp;
    forgetInterruption();
    if (!(e.target instanceof Node && field?.contains(e.target))) isInField = false;
    if (form && e.target instanceof Node && form.contains(e.target) && isWriting()) activeAt = e.timeStamp;
};

/** Has to come before every other listener for keys. */
export const enableWriting = () => {
    enableKeptText();
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('input', onInput, true);
    window.addEventListener('focusin', onFocus, true);
    window.addEventListener('focusout', onBlur, true);
    window.addEventListener('hashchange', onPage);
    window.addEventListener('pointerdown', onPointerDown, true);
    for (const type of [ 'wheel', 'touchmove' ]) {
        window.addEventListener(type, e => {
            actAt = e.timeStamp;
        }, { capture: true, passive: true });
    }
    window.addEventListener('submit', e => noteSent(e.timeStamp), true);
};
