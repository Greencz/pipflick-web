import globalize from 'lib/globalize';

import './subtitleNotice.scss';

/** Subtitles that load faster than this need no message. */
const PREPARING_DELAY = 800;

let element: HTMLElement | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Removes the message about subtitles, or one that is about to appear. */
export function hideSubtitleNotice() {
    clearTimeout(timer);
    element?.remove();
    element = undefined;
}

function show(text: string, onClick?: () => void, buttonText = 'TryAgain') {
    hideSubtitleNotice();

    element = document.createElement('div');
    element.className = 'subtitleNotice';
    element.setAttribute('role', 'status');

    const label = document.createElement('span');
    label.textContent = text;
    element.append(label);

    if (onClick) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = globalize.translate(buttonText);
        button.addEventListener('click', event => {
            event.stopPropagation();
            onClick();
        });
        element.append(button);
    }

    // The fullscreen element is the document, so the body is always visible
    document.body.append(element);
}

/** Says that the subtitles are on their way, unless they arrive right away. */
export function showSubtitlesPreparing() {
    hideSubtitleNotice();
    timer = setTimeout(() => show(globalize.translate('SubtitlesPreparing')), PREPARING_DELAY);
}

/** Says that the subtitles did not load and offers to try again. */
export function showSubtitlesFailed(onRetry: () => void) {
    show(globalize.translate('SubtitlesFailed'), onRetry);
}

/** Says for a few seconds that the subtitle file has no lines. */
export function showSubtitlesEmpty() {
    show(globalize.translate('SubtitlesEmpty'));
    timer = setTimeout(hideSubtitleNotice, 6000);
}

/** Says for a while that the subtitles belong to another version of the film. */
export function showSubtitlesDoNotFit(onChoose: () => void) {
    show(globalize.translate('SubtitlesDoNotFit'), () => {
        hideSubtitleNotice();
        onChoose();
    }, 'SubtitlesChoose');
    timer = setTimeout(hideSubtitleNotice, 12000);
}
