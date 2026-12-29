import './toast.scss';

interface Toast {
    text: string
    /** What pressing the message does, in a word or two. */
    action?: string
    onAction?: () => void
}

/** How long a message stays. Whoever wants to press it needs longer than whoever only reads it. */
const READ_TIME = 3300;
const PRESS_TIME = 7000;

let toastContainer: HTMLDivElement;

function getToastContainer() {
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.classList.add('toastContainer');
        document.body.appendChild(toastContainer);
    }

    return toastContainer;
}

function remove(elem: HTMLElement) {
    setTimeout(function () {
        elem.parentNode?.removeChild(elem);
    }, 300);
}

function hide(elem: HTMLElement) {
    elem.classList.add('toastHide');
    remove(elem);
}

/** The whole message is the button, which is easier to hit than a word in it. */
function createButton({ text, action, onAction }: Toast) {
    const elem = document.createElement('button');
    elem.type = 'button';
    elem.classList.add('toast', 'toast-button');
    elem.append(text);
    const label = document.createElement('span');
    label.classList.add('toast-action');
    label.textContent = action!;
    elem.append(' ', label);
    elem.addEventListener('click', () => {
        hide(elem);
        onAction!();
    }, { once: true });
    return elem;
}

function createText(text: string) {
    const elem = document.createElement('div');
    elem.classList.add('toast');
    elem.textContent = text;
    return elem;
}

export default function (options: string | Toast) {
    const wanted = typeof options === 'string' ? { text: options } : options;
    const isButton = !!wanted.action && !!wanted.onAction;
    const elem = isButton ? createButton(wanted) : createText(wanted.text);

    getToastContainer().appendChild(elem);

    setTimeout(function () {
        elem.classList.add('toastVisible');
        setTimeout(() => hide(elem), isButton ? PRESS_TIME : READ_TIME);
    }, 300);
}
