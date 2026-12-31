import { describe, expect, it } from 'vitest';

import { Queue } from './queue';

const make = (repeat: Queue<string>['repeat'] = 'RepeatNone', index = 0) => {
    const queue = new Queue<string>();
    queue.set([ 'a', 'b', 'c' ], index);
    queue.repeat = repeat;
    return queue;
};

describe('the queue', () => {
    it('stays at the last one when nothing more comes', () => {
        const queue = make('RepeatNone', 2);
        expect(queue.next).toBeUndefined();
        expect(queue.goNext()).toBe(false);
        expect(queue.current).toBe('c');
    });

    it('starts again when everything repeats', () => {
        const queue = make('RepeatAll', 2);
        expect(queue.next).toBe('a');
        expect(queue.goNext()).toBe(true);
        expect(queue.current).toBe('a');
    });

    it('repeats one by itself, and still goes on when somebody presses next', () => {
        const queue = make('RepeatOne');
        queue.goNext();
        expect(queue.current).toBe('a');
        queue.goNext(true);
        expect(queue.current).toBe('b');
    });

    it('does not go back before the first one', () => {
        const queue = make('RepeatNone', 1);
        expect(queue.goBack()).toBe(true);
        expect(queue.goBack()).toBe(false);
        expect(queue.current).toBe('a');
    });

    it('adds right after the current one, or at the end', () => {
        const queue = make();
        queue.addNext([ 'x' ]);
        queue.addLast([ 'y' ]);
        const all = [ queue.current ];
        while (queue.goNext()) all.push(queue.current);
        expect(all).toEqual([ 'a', 'x', 'b', 'c', 'y' ]);
    });

    it('takes a place that does not exist as the nearest one, and can be empty', () => {
        expect(make('RepeatNone', 9).current).toBe('c');
        expect(make('RepeatNone', -1).current).toBe('a');
        const queue = make('RepeatAll');
        queue.clear();
        expect(queue.current).toBeUndefined();
        expect(queue.goNext()).toBe(false);
    });
});
