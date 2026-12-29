import type { Api } from '@jellyfin/sdk/lib/api';

import { fetchNoticeSettings } from '../notifications/api';
import type { WatchMessage } from '../watchTogether/types';

import { askPhone, isInApp } from './phone';

/** Everything but the picture is gone while this is on the page. */
export const SMALL_CLASS = 'inSmallWindow';

const wantsChat = async (api: Api) => {
    const { Choices } = await fetchNoticeSettings(api);
    return Choices.find(({ Kind }) => Kind === 'Chat')?.Phone !== false;
};

/**
 * The server sends no notification to somebody who watches with the group, as the chat is on their screen. In a small
 * window it is not, so the phone says it. It takes that back by itself when the window is large again.
 */
export const announceMessage = async (api: Api, userId: string, groupId: string, message: WatchMessage) => {
    const isSmall = () => isInApp() && document.documentElement.classList.contains(SMALL_CLASS);
    if (!isSmall() || message.UserId === userId || !await wantsChat(api) || !isSmall()) return;
    await askPhone('chatMessage', { groupId, who: message.Name, text: message.Text });
};
