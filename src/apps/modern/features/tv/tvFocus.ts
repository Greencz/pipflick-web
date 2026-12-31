import autoFocuser from 'components/autoFocuser';
import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';
import { isTextField } from 'scripts/keyboardNavigation';

/** How often to look whether something is chosen. A row that loads again takes the chosen card with it. */
const CHECK_INTERVAL = 150;
/** How long a page may take to bring back what was chosen before, or its first film. */
const PAGE_TIMEOUT = 4000;
/** The same film is often in several rows, which don't arrive in their order. */
const EXACT_TIMEOUT = 1500;
/** What a window is about often comes a moment after the window. */
const MODAL_TIMEOUT = 3000;
/** As many pages back as anybody goes with a remote control. */
const MAX_REMEMBERED = 50;
/** Nobody presses OK on a card by mistake when it takes the choice only after a pause. */
const CARD_PAUSE = 1200;

/** The player decides by itself what is chosen. */
const OWN_FOCUS_PATHS = [ '/video' ];

interface Mark {
    selector?: string
    /** Which one of those that match the selector, or of everything on the page. */
    index: number
}

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

const getMain = () => document.querySelector<HTMLElement>('main');
const isNothing = (element: Element | null) => !element || element === document.body || element === document.documentElement;
const quote = (value: string) => value.replace(/["\\]/g, '\\$&');

const getSelector = (element: HTMLElement) => {
    const itemId = element.getAttribute('data-id');
    if (itemId) return `[data-id="${quote(itemId)}"]`;
    if (element.id) return `[id="${quote(element.id)}"]`;
    const address = element.getAttribute('href');
    return address ? `a[href="${quote(address)}"]` : undefined;
};

/** Only what can be seen. A film page that was left stays in the document, and its buttons have the id of the film too. */
const getAll = (selector: string | undefined, root: ParentNode): HTMLElement[] => {
    const all: HTMLElement[] = focusManager.getFocusableElements(root);
    return selector ? all.filter(i => i.matches(selector)) : all;
};

/** Enough to find the same thing again after the page was built anew. */
export const getMark = (element: HTMLElement, root: ParentNode): Mark => {
    const selector = getSelector(element);
    return { selector, index: getAll(selector, root).indexOf(element) };
};

export const findMark = ({ selector, index }: Mark, root: ParentNode, isExact = false): HTMLElement | undefined => {
    const all = getAll(selector, root);
    return all[index] ?? (selector && !isExact ? all[0] : undefined);
};

const getDistance = (a: Box, b: Box) => {
    const x = (a.left + (a.width / 2)) - (b.left + (b.width / 2));
    const y = (a.top + (a.height / 2)) - (b.top + (b.height / 2));
    return (x * x) + (y * y);
};

/** What a page is mostly opened for: its films, or the button that plays one. */
const MAIN_CHOICE = '[data-tv-rows], .itemsContainer, .mainDetailButtons';
/** The button a window was opened for. Never one that takes something away. */
const MODAL_CHOICE = '[aria-selected="true"], [aria-pressed="true"], .Mui-selected, .MuiButton-contained:not(.MuiButton-containedError):not(:disabled)';

/** Only one entry of an open menu can be reached with Tab. The arrows of the menu choose the others too. */
const MENU_ENTRY = '[role^="menuitem"], [role="option"]';

/** What took the place of something that is gone. */
export const findNearest = (elements: HTMLElement[], box: Box) => {
    let nearest: HTMLElement | undefined;
    let least = Infinity;
    for (const element of elements) {
        const distance = getDistance(element.getBoundingClientRect(), box);
        if (distance < least) {
            nearest = element;
            least = distance;
        }
    }
    return nearest;
};

/**
 * Takes care that something is always chosen while a remote control is used, as without it the arrows start nowhere:
 * on a new page, in a window that opened, where a list was loaded again, and in the same place after going back.
 */
class TvFocus {
    private timer?: ReturnType<typeof setInterval>;
    private readonly marks = new Map<string, Mark>();
    /** The address. The history has the same key for every page that was opened by a plain link. */
    private path = '';
    /** Since when a new page waits for its first choice. */
    private waitingSince?: number;
    private wanted?: Mark;
    /** What was found for it. Older pages choose their first film once they are loaded, which can be after this. */
    private restored?: HTMLElement;
    private lastBox?: Box;
    private lastInPage?: HTMLElement;
    private modal?: HTMLElement;
    /** Since when a window waits for the button it was opened for. */
    private modalSince?: number;
    /** An invitation or something else over the page that was offered already. */
    private card?: HTMLElement;
    private lastKeyAt = 0;

    start() {
        window.addEventListener('focusin', this.onFocus);
        window.addEventListener('keydown', this.onKey, true);
        window.addEventListener('pointerdown', this.onKey, true);
        this.timer = setInterval(this.check, CHECK_INTERVAL);
    }

    stop() {
        clearInterval(this.timer);
        window.removeEventListener('focusin', this.onFocus);
        window.removeEventListener('keydown', this.onKey, true);
        window.removeEventListener('pointerdown', this.onKey, true);
    }

    onPage(path: string, isBack: boolean) {
        this.path = path;
        this.wanted = isBack ? this.marks.get(path) : undefined;
        this.restored = undefined;
        this.waitingSince = Date.now();
        this.lastInPage = undefined;
        this.lastBox = undefined;
    }

    /** From the menu back to where somebody was on the page. */
    focusPage() {
        const main = getMain();
        if (!main) return;
        if (this.lastInPage?.isConnected && focusManager.isCurrentlyFocusable(this.lastInPage)) focusManager.focus(this.lastInPage);
        else autoFocuser.autoFocus(main);
    }

    private readonly onFocus = ({ target }: FocusEvent) => {
        const element = target as HTMLElement;
        const main = getMain();
        if (!main?.contains(element) || element === main) return;
        // Nobody pressed anything, so it was the page itself
        if (element !== this.restored && this.isRestored()) {
            focusManager.focus(this.restored);
            return;
        }
        this.lastInPage = element;
        this.lastBox = element.getBoundingClientRect();
        // Until the page is ready it chooses by itself, which is not what somebody wants to come back to
        if (this.wanted && this.waitingSince !== undefined) return;
        this.marks.delete(this.path);
        this.marks.set(this.path, getMark(element, main));
        if (this.marks.size > MAX_REMEMBERED) this.marks.delete(this.marks.keys().next().value!);
    };

    /** Whoever moves on by themselves is not pulled back when the rest of the page arrives. */
    private readonly onKey = () => {
        this.lastKeyAt = Date.now();
        this.modalSince = undefined;
        if (getMain()?.contains(document.activeElement)) this.finishPage();
    };

    private finishPage() {
        this.waitingSince = undefined;
        this.wanted = undefined;
        this.restored = undefined;
    }

    private readonly check = () => {
        if (!layoutManager.tv || document.querySelector('.dialogContainer .dialog.opened')) return;
        const active = document.activeElement as HTMLElement | null;
        if (this.offerCard(active)) return;
        const modal = focusManager.getTopModal() as HTMLElement | undefined;
        if (modal) {
            this.chooseInModal(modal, active);
            return;
        }
        this.modal = undefined;
        if (OWN_FOCUS_PATHS.includes(this.path.split('?')[0])) return;
        if (this.waitingSince !== undefined) this.choosePage(active, Date.now() - this.waitingSince);
        else if (isNothing(active)) this.recover();
    };

    /** A card that comes gets the choice, so OK answers it. During a film the keys stay with the film. */
    private offerCard(active: HTMLElement | null) {
        const card = document.querySelector<HTMLElement>('[data-tv-card]') ?? undefined;
        if (!card) this.card = undefined;
        if (!card || card === this.card || (active && isTextField(active)) || OWN_FOCUS_PATHS.includes(this.path.split('?')[0])) return false;
        // A page that is not ready takes the choice for its films a moment later
        if (this.waitingSince !== undefined || Date.now() - this.lastKeyAt < CARD_PAUSE) return false;
        const [ first ] = focusManager.getFocusableElements(card, 1);
        if (!first) return false;
        this.card = card;
        focusManager.focus(first);
        return true;
    }

    private chooseInModal(modal: HTMLElement, active: HTMLElement | null) {
        if (modal !== this.modal) {
            this.modal = modal;
            this.modalSince = Date.now();
        }
        // The window itself gets the focus when it opens, and closing it comes first in it
        const hasChoice = !!active && modal.contains(active) && (focusManager.isFocusable(active) || active.matches(MENU_ENTRY));
        const isNew = this.modalSince !== undefined && Date.now() - this.modalSince < MODAL_TIMEOUT;
        if (hasChoice && (!isNew || isTextField(active) || active.matches(MODAL_CHOICE) || active.matches(MENU_ENTRY))) {
            this.modalSince = undefined;
            return;
        }

        const main = isNew || !hasChoice ? Array.from(modal.querySelectorAll<HTMLElement>(MODAL_CHOICE)).find(i => focusManager.isCurrentlyFocusable(i)) : undefined;
        if (main) {
            focusManager.focus(main);
            return;
        }
        if (hasChoice) return;
        const all = focusManager.getFocusableElements(modal) as HTMLElement[];
        const element = all.find(i => i.getAttribute('aria-label') !== globalize.translate('ButtonClose')) ?? all[0];
        if (element) focusManager.focus(element);
    }

    private choosePage(active: HTMLElement | null, waited: number) {
        const main = getMain();
        if (!main) return;
        const isLate = waited > PAGE_TIMEOUT;
        if (this.wanted && (this.restore(this.wanted, main, active, waited) || !isLate)) return;
        this.wanted = undefined;

        // Whatever is there first is chosen, and the films once they arrive. A field somebody is meant to write in stays
        const isInPage = !!active && main.contains(active) && active !== main;
        if (isInPage && (isTextField(active) || active.closest(MAIN_CHOICE))) {
            this.finishPage();
            return;
        }
        const film = this.findFilm(main);
        if (film) focusManager.focus(film);
        else if (!isInPage && !main.querySelector('[data-tv-rows]')) autoFocuser.autoFocus(main);
        if (!isLate) return;

        this.finishPage();
        if (!isNothing(document.activeElement)) return;
        const [ first ] = focusManager.getFocusableElements(main, 1);
        (first ?? document.querySelector<HTMLElement>('[data-tv-menu] [aria-current="page"]'))?.focus();
    }

    /** Whether what was chosen before is chosen again. */
    private restore(wanted: Mark, main: HTMLElement, active: HTMLElement | null, waited: number) {
        const element = this.isRestored() ? this.restored : findMark(wanted, main, waited < EXACT_TIMEOUT);
        if (!element) return false;
        this.restored = element;
        if (element !== active) focusManager.focus(element);
        if (waited > PAGE_TIMEOUT) this.finishPage();
        return true;
    }

    private isRestored() {
        return !!this.restored?.isConnected && focusManager.isCurrentlyFocusable(this.restored);
    }

    private findFilm(main: HTMLElement) {
        for (const group of main.querySelectorAll(MAIN_CHOICE)) {
            const [ first ] = focusManager.getFocusableElements(group, 1);
            if (first) return first as HTMLElement;
        }
    }

    private recover() {
        const main = getMain();
        if (!main) return;
        // A card or a window took the choice and is gone
        if (this.lastInPage?.isConnected && focusManager.isCurrentlyFocusable(this.lastInPage)) {
            focusManager.focus(this.lastInPage);
            return;
        }
        const elements = focusManager.getFocusableElements(main);
        const element = this.lastBox ? findNearest(elements, this.lastBox) : elements[0];
        if (element) focusManager.focus(element);
    }
}

export const tvFocus = new TvFocus();
