import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const askPhone = vi.hoisted(() => vi.fn());
vi.mock('./phone', () => ({ askPhone }));

import { lendPickers } from './pickers';

const add = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector('input')!;
};
const click = (input: HTMLInputElement) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    input.dispatchEvent(event);
    return event.defaultPrevented;
};

describe('picking a day or a time in the app', () => {
    let stop: () => void;
    beforeEach(() => {
        stop = lendPickers();
    });
    afterEach(() => {
        stop();
        askPhone.mockReset();
    });

    it('puts in what was picked and tells the page', async () => {
        askPhone.mockResolvedValue({ value: '2027-01-02' });
        const input = add('<input type="date" value="2026-12-31" min="2026-12-30">');
        const onInput = vi.fn();
        input.addEventListener('input', onInput);
        expect(click(input)).toBe(true);
        expect(askPhone).toHaveBeenCalledWith('pick', { kind: 'date', value: '2026-12-31', min: '2026-12-30' });
        await vi.waitFor(() => expect(input.value).toBe('2027-01-02'));
        expect(onInput).toHaveBeenCalledOnce();
    });

    it('keeps the time when somebody thinks better of it', async () => {
        askPhone.mockResolvedValue({ value: null });
        const input = add('<input type="time" value="20:00">');
        click(input);
        await Promise.resolve();
        expect(input.value).toBe('20:00');
    });

    it('leaves everything else alone', () => {
        expect(click(add('<input type="text">'))).toBe(false);
        expect(click(add('<input type="date" is="emby-input">'))).toBe(false);
        expect(click(add('<input type="time" disabled>'))).toBe(false);
        stop();
        expect(click(add('<input type="time">'))).toBe(false);
        expect(askPhone).not.toHaveBeenCalled();
    });
});
