/** What is played one after another. */

export type Repeat = 'RepeatNone' | 'RepeatAll' | 'RepeatOne';

export class Queue<T> {
    private items: T[] = [];
    private index = -1;
    repeat: Repeat = 'RepeatNone';

    get current(): T | undefined {
        return this.items[this.index];
    }

    private getNextIndex(isWished: boolean) {
        // Whoever presses "next" does not want the same one again
        if (this.repeat === 'RepeatOne' && !isWished) return this.index;
        const next = this.index + 1;
        return this.repeat === 'RepeatAll' && next >= this.items.length ? 0 : next;
    }

    /** What comes when the current one ends. */
    get next(): T | undefined {
        return this.items[this.getNextIndex(false)];
    }

    set(items: T[], index = 0) {
        this.items = items.slice();
        this.index = Math.min(Math.max(index, 0), items.length - 1);
    }

    clear() {
        this.set([]);
    }

    /** False when there is nothing more, and then everything stays as it is. */
    goNext(isWished = false) {
        const index = this.getNextIndex(isWished);
        if (!this.items[index]) return false;
        this.index = index;
        return true;
    }

    goBack() {
        if (this.index < 1) return false;
        this.index--;
        return true;
    }

    addNext(items: T[]) {
        this.items.splice(this.index + 1, 0, ...items);
    }

    addLast(items: T[]) {
        this.items.push(...items);
    }
}
