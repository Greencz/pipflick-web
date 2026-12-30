import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

import shell from 'scripts/shell';
import globalize from 'lib/globalize';

import { askPhone, type DownloadState, isInApp } from './phone';

/** One film at a time. A whole series is a lot, so it stays in the menu with everything else. */
const TYPES: (BaseItemKind | undefined)[] = [ BaseItemKind.Movie, BaseItemKind.Episode, BaseItemKind.Video, BaseItemKind.MusicVideo ];

/** Somebody may remove the film in the list of the app, which the page does not hear of. */
const LOOK_AGAIN = 3000;

const LOOKS: Record<DownloadState, { icon: string, caption: string }> = {
    none: { icon: 'get_app', caption: 'Download' },
    failed: { icon: 'get_app', caption: 'Download' },
    queued: { icon: 'downloading', caption: 'PhoneDownloading' },
    downloading: { icon: 'downloading', caption: 'PhoneDownloading' },
    downloaded: { icon: 'download_done', caption: 'PhoneDownloaded' }
};
const ICONS = [ ...new Set(Object.values(LOOKS).map(i => i.icon)) ];

export const canTakeAlong = (item: BaseItemDto) => isInApp() && !!item.CanDownload && TYPES.includes(item.Type);

const show = (button: HTMLElement, state: DownloadState) => {
    const { icon, caption } = LOOKS[state];
    const text = globalize.translate(caption);
    button.dataset.state = state;
    button.title = text;
    const captionElement = button.querySelector('.detailButton-caption');
    if (captionElement) captionElement.textContent = text;
    const iconElement = button.querySelector('.material-icons');
    iconElement?.classList.remove(...ICONS);
    iconElement?.classList.add(icon);
    button.classList.remove('hide');
};

/**
 * Shows on the page of a film whether it is on this phone.
 * @returns stops looking
 */
export const watchDownload = (button: HTMLElement, item: BaseItemDto) => {
    if (!canTakeAlong(item)) return () => { /* nothing to stop */ };
    let timer: ReturnType<typeof setTimeout>;
    let isStopped = false;

    const look = async () => {
        try {
            const { state } = await askPhone('downloadState', { itemId: item.Id! });
            if (isStopped) return;
            show(button, state);
            timer = setTimeout(look, LOOK_AGAIN);
        } catch (err) {
            // An older app does not know, and still downloads
            console.debug('[Phone] whether it is on the phone is not known', err);
            if (!isStopped) show(button, 'none');
        }
    };
    void look();

    return () => {
        isStopped = true;
        clearTimeout(timer);
    };
};

/** Opens the list of the app when the film is there already, or on its way. Returns whether it did. */
export const openIfTaken = (button: HTMLElement) => {
    const { state } = button.dataset;
    if (!state || state === 'none' || state === 'failed') return false;
    shell.openDownloadManager();
    return true;
};
