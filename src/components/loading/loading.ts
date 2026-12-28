import { POPCORN } from './popcorn';

import './loading.scss';

let loader: HTMLDivElement | undefined;

function createLoader(): HTMLDivElement {
    const elem = document.createElement('div');
    elem.setAttribute('dir', 'ltr');
    elem.classList.add('docspinner');
    elem.innerHTML = POPCORN;

    document.body.appendChild(elem);
    return elem;
}

export function show() {
    if (!loader) {
        loader = createLoader();
    }
    loader.classList.add('docspinner-active');
}

export function hide() {
    if (loader) {
        loader.classList.remove('docspinner-active');
    }
}

const loading = {
    show,
    hide
};

window.Loading = loading;

export default loading;
