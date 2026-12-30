/*
 * A film can open over a field with text in it, and its page goes away. The text is kept until somebody is back there.
 */

/** How long the page has for bringing its field back. */
const LOOK_FOR = 5000;
const LOOK_EVERY = 250;
/** After this long they have forgotten it too. */
const KEEP_FOR = 6 * 60 * 60 * 1000;

interface KeptText {
    path: string
    /** What tells the field from others on that page. */
    name: string
    text: string
    at: number
}

let kept: KeptText | undefined;

const getPath = () => window.location.hash.split('?')[0];

const getName = (field: HTMLElement) => {
    const { id, name, placeholder } = field as HTMLInputElement;
    // React numbers its own ids anew on every page
    const ownId = /[:«»]|^_r_/.test(id) ? '' : id;
    const label = (field as HTMLInputElement).labels?.[0]?.textContent;
    return [ field.tagName, ownId, name, field.getAttribute('aria-label') ?? label ?? placeholder ].join('|');
};

const isFilled = (field: HTMLElement) => !!(field as HTMLInputElement).value;

/** The page the last key was in. By the time the film is open, the address is another one. */
let fieldPath = '';

/** Remembers what is in a field that is about to go away. */
export const keepText = (field: HTMLElement) => {
    const { type, value } = field as HTMLInputElement;
    // Nobody wants a password to come back by itself
    if (type === 'password' || !value?.trim()) return;
    // What somebody types to find something in a list is not missed, and would hide the rest of the list
    if (field.dataset.keepText === 'off') return;
    kept = { path: fieldPath, name: getName(field), text: value, at: Date.now() };
};

/** Puts the text back, if this is the field it was written in and it is empty. */
export const bringText = (field: HTMLElement) => {
    fieldPath = getPath();
    if (!kept || Date.now() - kept.at > KEEP_FOR || kept.path !== fieldPath || kept.name !== getName(field)) return false;
    const { text } = kept;
    kept = undefined;
    if (isFilled(field)) return true;
    // The way React notices it
    const proto = field.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
};

const lookForField = () => {
    if (kept?.path !== getPath()) return;
    const end = Date.now() + LOOK_FOR;
    const timer = setInterval(() => {
        const fields = [ ...document.querySelectorAll<HTMLElement>('input, textarea') ].filter(field => field.getClientRects().length > 0);
        if (!kept || Date.now() > end || fields.some(bringText)) clearInterval(timer);
    }, LOOK_EVERY);
};

/** Looks for the field whenever a page opens. In a window it comes back as soon as somebody goes to the field. */
export const enableKeptText = () => {
    window.addEventListener('hashchange', lookForField);
    window.addEventListener('popstate', lookForField);
};
