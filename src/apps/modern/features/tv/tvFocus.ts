import autoFocuser from 'components/autoFocuser';
import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';

/** How often to look whether something is chosen. A row that loads again takes the chosen card with it. */
const CHECK_INTERVAL = 150;
/** How long a page may take to bring back what was chosen before, or its first film. */
const PAGE_TIMEOUT = 4000;
/** As many pages back as anybody goes with a remote control. */
const MAX_REMEMBERED = 50;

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

/** Enough to find the same thing again after the page was built anew. */
export const getMark = (element: HTMLElement, root: ParentNode): Mark => {
    const selector = getSelector(element);
    const all = selector ? Array.from(root.querySelectorAll(selector)) : focusManager.getFocusableElements(root);
    return { selector, index: all.indexOf(element) };
};

export const findMark = ({ selector, index }: Mark, root: ParentNode): HTMLElement | undefined => {
    const all: HTMLElement[] = selector ? Array.from(root.querySelectorAll<HTMLElement>(selector)) : focusManager.getFocusableElements(root);
    const element = all[index] ?? (selector ? all[0] : undefined);
    return element && focusManager.isCurrentlyFocusable(element) ? element : undefined;
};

const getDistance = (a: Box, b: Box) => {
    const x = (a.left + (a.width / 2)) - (b.left + (b.width / 2));
    const y = (a.top + (a.height / 2)) - (b.top + (b.height / 2));
    return (x * x) + (y * y);
};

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
    private pageKey = '';
    private path = '';
    /** Since when a new page waits for its first choice. */
    private waitingSince?: number;
    private wanted?: Mark;
    private lastBox?: Box;
    private lastInPage?: HTMLElement;

    start() {
        window.addEventListener('focusin', this.onFocus);
        window.addEventListener('keydown', this.onKey, true);
        this.timer = setInterval(this.check, CHECK_INTERVAL);
    }

    stop() {
        clearInterval(this.timer);
        window.removeEventListener('focusin', this.onFocus);
        window.removeEventListener('keydown', this.onKey, true);
    }

    onPage(path: string, key: string, isBack: boolean) {
        this.path = path.split('?')[0];
        this.pageKey = key;
        this.wanted = isBack ? this.marks.get(key) : undefined;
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
        this.lastInPage = element;
        this.lastBox = element.getBoundingClientRect();
        // Until the page is ready it chooses by itself, which is not what somebody wants to come back to
        if (this.wanted && this.waitingSince !== undefined) return;
        this.marks.delete(this.pageKey);
        this.marks.set(this.pageKey, getMark(element, main));
        if (this.marks.size > MAX_REMEMBERED) this.marks.delete(this.marks.keys().next().value!);
    };

    /** Whoever moves on by themselves is not pulled back when the rest of the page arrives. */
    private readonly onKey = () => {
        if (getMain()?.contains(document.activeElement)) this.finishPage();
    };

    private finishPage() {
        this.waitingSince = undefined;
        this.wanted = undefined;
    }

    private readonly check = () => {
        if (!layoutManager.tv || document.querySelector('.dialogContainer .dialog.opened')) return;
        const active = document.activeElement as HTMLElement | null;
        const modal = focusManager.getTopModal() as HTMLElement | undefined;
        if (modal) {
            // The window itself gets the focus when it opens
            if (!modal.contains(active) || !focusManager.isFocusable(active)) this.focusModal(modal);
            return;
        }
        if (OWN_FOCUS_PATHS.includes(this.path)) return;
        if (this.waitingSince !== undefined) this.choosePage(active, Date.now() - this.waitingSince);
        else if (isNothing(active)) this.recover();
    };

    private focusModal(modal: HTMLElement) {
        const [ first ] = Array.from(modal.querySelectorAll<HTMLElement>('[aria-selected="true"], .Mui-selected, [data-tv-first]'))
            .filter(i => focusManager.isCurrentlyFocusable(i));
        if (first) focusManager.focus(first);
        else focusManager.autoFocus(modal);
    }

    private choosePage(active: HTMLElement | null, waited: number) {
        const main = getMain();
        if (!main) return;
        const isLate = waited > PAGE_TIMEOUT;
        if (this.wanted) {
            const element = findMark(this.wanted, main);
            if (element) {
                this.finishPage();
                focusManager.focus(element);
                return;
            }
            if (!isLate) return;
            this.wanted = undefined;
        }

        // A page that says what comes first is waited for, unless there is nothing of it
        const first = main.querySelector('[data-tv-rows]');
        const card = first && focusManager.getFocusableElements(first, 1)[0];
        if (card) focusManager.focus(card);
        else if (first && !isLate) return;
        else if (!main.contains(active)) autoFocuser.autoFocus(main);

        if (main.contains(document.activeElement)) this.finishPage();
        else if (isLate && isNothing(document.activeElement)) document.querySelector<HTMLElement>('[data-tv-menu] [aria-current="page"]')?.focus();
    }

    private recover() {
        const main = getMain();
        if (!main) return;
        const elements = focusManager.getFocusableElements(main);
        const element = this.lastBox ? findNearest(elements, this.lastBox) : elements[0];
        if (element) focusManager.focus(element);
    }
}

export const tvFocus = new TvFocus();
