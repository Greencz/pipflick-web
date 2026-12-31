/**
 * Gaps between flex items, for engines that only know them in a grid: Chromium before 84, so TVs up to 2021.
 * They do tell what the gap should be, which is given to the items as a margin.
 */

interface Given {
    side: 'marginTop' | 'marginLeft' | 'marginRight' | 'marginBottom'
    before: string
}

const given = new WeakMap<HTMLElement, Given[]>();
const waiting = new Set<Element>();
let isPlanned = false;

/** Whether this browser needs any of it. Measured, as it says yes to the question whether it knows the property. */
export const isFlexGapMissing = () => {
    const box = document.createElement('div');
    box.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
    box.append(document.createElement('i'), document.createElement('i'));
    document.body.append(box);
    const isMissing = box.scrollHeight !== 1;
    box.remove();
    return isMissing;
};

const takeBack = (item: HTMLElement) => {
    given.get(item)?.forEach(({ side, before }) => {
        item.style[side] = before;
    });
    given.delete(item);
};

const give = (item: HTMLElement, sides: Partial<Record<Given['side'], number>>) => {
    const style = getComputedStyle(item);
    const list: Given[] = [];
    for (const [ name, gap ] of Object.entries(sides)) {
        const side = name as Given['side'];
        const own = parseFloat(style[side]) || 0;
        // Pushed to the other end by an automatic margin, so it is far enough away
        if (!gap || item.style[side] === 'auto' || own > gap * 4) continue;
        list.push({ side, before: item.style[side] });
        item.style[side] = `${own + gap}px`;
    }
    given.set(item, list);
};

/** What the gap of this box means for each of the items in it. */
export const spread = (box: HTMLElement) => {
    const items = Array.from(box.children).filter((i): i is HTMLElement => i instanceof HTMLElement);
    items.forEach(takeBack);

    const style = getComputedStyle(box);
    if (style.display !== 'flex' && style.display !== 'inline-flex') return;
    const columnGap = parseFloat(style.columnGap) || 0;
    const rowGap = parseFloat(style.rowGap) || 0;
    if (!columnGap && !rowGap) return;

    const shown = Array.from(box.childNodes).filter((i): i is HTMLElement | Text => {
        // Words next to an icon are an item as well, but can't have a margin
        if (i instanceof Text) return !!i.data.trim();
        if (!(i instanceof HTMLElement)) return false;
        const { display, position } = getComputedStyle(i);
        return display !== 'none' && position !== 'absolute' && position !== 'fixed';
    });
    const isColumn = style.flexDirection.startsWith('column');
    const isReversed = style.flexDirection.endsWith('reverse');
    const isWrapped = style.flexWrap !== 'nowrap' && !isColumn;
    shown.forEach((item, index) => {
        const next = shown[index + 1];
        if (item instanceof Text) return;
        if (isWrapped) {
            give(item, { marginRight: next ? columnGap : 0, marginBottom: rowGap });
            return;
        }
        const [ start, end ] = (isColumn ? [ 'marginTop', 'marginBottom' ] : [ 'marginLeft', 'marginRight' ]) as Given['side'][];
        const gap = isColumn ? rowGap : columnGap;
        give(item, {
            [isReversed ? end : start]: index ? gap : 0,
            [isReversed ? start : end]: next instanceof Text ? gap : 0
        });
    });
};

const work = () => {
    isPlanned = false;
    const boxes = Array.from(waiting);
    waiting.clear();
    for (const box of boxes) {
        if (box.isConnected && box instanceof HTMLElement && box.children.length) spread(box);
    }
};

const plan = (element: Element | null, isDeep: boolean) => {
    if (!element) return;
    waiting.add(element);
    if (isDeep) for (const inner of element.querySelectorAll('*')) waiting.add(inner);
    if (isPlanned) return;
    isPlanned = true;
    requestAnimationFrame(work);
};

/** Looks after everything that is on the page or comes to it. */
export const enableFlexGap = () => {
    document.documentElement.classList.add('noFlexGap');
    plan(document.body, true);
    new MutationObserver(changes => {
        for (const { type, target, addedNodes, removedNodes } of changes) {
            if (type === 'attributes') {
                // It may be shown or hidden now, which moves the others, and what is in it may look different
                plan(target as Element, target !== document.body);
                plan((target as Element).parentElement, false);
                continue;
            }
            if (addedNodes.length || removedNodes.length) plan(target as Element, false);
            addedNodes.forEach(node => {
                if (node instanceof Element) plan(node, true);
            });
        }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: [ 'class' ] });
};
