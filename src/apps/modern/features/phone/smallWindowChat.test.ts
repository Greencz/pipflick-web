import type { Api } from '@jellyfin/sdk/lib/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({ isInApp: vi.fn(() => true), askPhone: vi.fn(() => Promise.resolve(null)) }));
const choices = vi.hoisted(() => ({ Choices: [] as { Kind: string, Bell: boolean, Phone: boolean }[] }));
vi.mock('./phone', () => phone);
vi.mock('../notifications/api', () => ({ fetchNoticeSettings: () => Promise.resolve(choices) }));

import { announceMessage, SMALL_CLASS } from './smallWindowChat';

const message = { Id: 1, UserId: 'anna', Name: 'Anna', Text: 'Look at that!', DateCreated: '2026-12-29T20:00:00Z' };
const announce = (userId = 'ben') => announceMessage({} as Api, userId, 'group', message);

describe('a message while the picture is in a small window', () => {
    beforeEach(() => {
        phone.askPhone.mockClear();
        phone.isInApp.mockReturnValue(true);
        choices.Choices = [ { Kind: 'Chat', Bell: true, Phone: true } ];
        document.documentElement.classList.add(SMALL_CLASS);
    });

    it('is said by the phone', async () => {
        await announce();
        expect(phone.askPhone).toHaveBeenCalledWith('chatMessage', { groupId: 'group', who: 'Anna', text: 'Look at that!' });
    });

    it('is not, when they wrote it themselves', async () => {
        await announce('anna');
        expect(phone.askPhone).not.toHaveBeenCalled();
    });

    it('is not, when the chat is on the screen or they do not want to hear of it', async () => {
        choices.Choices = [ { Kind: 'Chat', Bell: true, Phone: false } ];
        await announce();
        document.documentElement.classList.remove(SMALL_CLASS);
        choices.Choices = [];
        await announce();
        expect(phone.askPhone).not.toHaveBeenCalled();
    });
});
