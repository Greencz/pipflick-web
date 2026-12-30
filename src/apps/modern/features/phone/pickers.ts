import { askPhone } from './phone';

/** The way a browser sets it when somebody types. React only listens to that. */
const setValue = (input: HTMLInputElement, value: string) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
};

const onClick = (event: MouseEvent) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || (input.type !== 'date' && input.type !== 'time') || input.disabled || input.readOnly) return;
    // The metadata editor lets people empty its dates, which only the picker of the browser can do
    if (input.hasAttribute('is')) return;
    event.preventDefault();
    askPhone('pick', { kind: input.type, value: input.value, min: input.min || undefined }).then(({ value }) => {
        if (value) setValue(input, value);
    }).catch((err: unknown) => {
        console.warn('[Phone] nothing to pick a time with', err);
        input.showPicker();
    });
};

/** Fields for a day or a time open a window of the app, in its colours and with the clock of the phone. Returns how to stop. */
export const lendPickers = () => {
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
};
