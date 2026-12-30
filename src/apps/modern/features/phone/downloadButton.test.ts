import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({ isInApp: vi.fn(), askPhone: vi.fn() }));
const openDownloadManager = vi.hoisted(() => vi.fn());
vi.mock('./phone', () => phone);
vi.mock('scripts/shell', () => ({ default: { openDownloadManager } }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));

import { openIfTaken, watchDownload } from './downloadButton';

const FILM = { Id: 'f', Type: BaseItemKind.Movie, CanDownload: true };

const makeButton = () => {
    const button = document.createElement('button');
    button.className = 'hide';
    button.innerHTML = '<span class="material-icons get_app"></span><span class="detailButton-caption">Download</span>';
    return button;
};

describe('the button to take a film along', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        phone.isInApp.mockReturnValue(true);
    });

    it('says when the film is on the phone, and opens the list then', async () => {
        phone.askPhone.mockResolvedValue({ state: 'downloaded' });
        const button = makeButton();
        const stop = watchDownload(button, FILM);
        await vi.waitFor(() => expect(button.title).toBe('PhoneDownloaded'));
        stop();
        expect(button.classList.contains('hide')).toBe(false);
        expect(button.querySelector('.material-icons')?.className).toBe('material-icons download_done');
        expect(openIfTaken(button)).toBe(true);
        expect(openDownloadManager).toHaveBeenCalledOnce();
    });

    it('downloads what is not there, also in an app that cannot tell', async () => {
        phone.askPhone.mockRejectedValue(new Error('unknown'));
        const button = makeButton();
        watchDownload(button, FILM);
        await vi.waitFor(() => expect(button.dataset.state).toBe('none'));
        expect(openIfTaken(button)).toBe(false);
        expect(openDownloadManager).not.toHaveBeenCalled();
    });

    it('is not there in a browser, for a whole series, or without permission', () => {
        const button = makeButton();
        watchDownload(button, { ...FILM, Type: BaseItemKind.Series });
        watchDownload(button, { ...FILM, CanDownload: false });
        phone.isInApp.mockReturnValue(false);
        watchDownload(button, FILM);
        expect(phone.askPhone).not.toHaveBeenCalled();
        expect(button.classList.contains('hide')).toBe(true);
    });
});
