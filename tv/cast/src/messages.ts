/** What phones and computers say to the TV: `chromecastPlayer` of the web client, and the same one inside of the Android app. */
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import type { PlayOptions, Player } from './player';
import type { Repeat } from './queue';
import type { Access } from './server';

export const NAMESPACE = 'urn:x-cast:com.connectsdk';

interface Options extends PlayOptions {
    ItemId?: string
    position?: number
    index?: number
    RepeatMode?: Repeat
    maxBitrate?: number
}

export interface Message {
    command: string
    options: Options
    access: Access
    maxBitrate?: number
    language?: unknown
    subtitleLook?: unknown
    subtitleAppearance?: unknown
    subtitleBurnIn?: string
}

/** Undefined for something that does not come from PipFlick or Jellyfin. */
export const readMessage = (data: unknown): Message | undefined => {
    let message = data as Record<string, unknown> | undefined;
    if (typeof data === 'string') {
        try {
            message = JSON.parse(data);
        } catch {
            return undefined;
        }
    }
    const { command, serverAddress, accessToken, userId, receiverName } = message ?? {};
    if (typeof command !== 'string' || typeof accessToken !== 'string' || !accessToken) return undefined;
    // It is asked for everything, and pictures from it are shown
    if (typeof serverAddress !== 'string' || !/^https?:\/\/[^\s"'\\]+$/i.test(serverAddress)) return undefined;
    return {
        ...message,
        command,
        options: (message!.options ?? {}) as Options,
        access: {
            address: serverAddress.replace(/\/$/, ''),
            token: accessToken,
            userId: typeof userId === 'string' ? userId : '',
            device: typeof receiverName === 'string' && receiverName ? receiverName : 'Google Cast'
        }
    };
};

const isItem = (item?: BaseItemDto): item is BaseItemDto => !!item?.Id;

/** False when the command is unknown. A newer sender may know more than this page. */
export const obey = (player: Player, { command, options }: Message, setMuted: (isMuted?: boolean) => void) => {
    const items = (options.items ?? []).filter(isItem);
    const has = items.length > 0;
    const commands: Record<string, () => unknown> = {
        Identify: () => player.greet(),
        PlayNow: () => has && player.play({ ...options, items }),
        PlayNext: () => has && player.add(items, true),
        PlayLast: () => has && player.add(items, false),
        Shuffle: () => has && player.shuffle(items[0]),
        InstantMix: () => has && player.playSimilar(items[0]),
        Stop: () => player.stop(),
        Pause: () => player.pause(),
        Unpause: () => player.unpause(),
        PlayPause: () => player.toggle(),
        NextTrack: () => player.next(),
        PreviousTrack: () => player.previous(),
        Seek: () => Number.isFinite(options.position) && player.seek(options.position!),
        SetAudioStreamIndex: () => Number.isFinite(options.index) && player.setAudio(options.index!),
        SetSubtitleStreamIndex: () => player.setSubtitles(options.index ?? -1),
        SetMaxStreamingBitrate: () => player.changeBitrate(options.maxBitrate ?? 0),
        SetRepeatMode: () => player.setRepeat(options.RepeatMode ?? 'RepeatNone'),
        DisplayContent: () => options.ItemId && player.showItem(options.ItemId),
        Mute: () => setMuted(true),
        Unmute: () => setMuted(false),
        ToggleMute: () => setMuted()
    };
    if (!Object.prototype.hasOwnProperty.call(commands, command)) return false;
    commands[command]();
    return true;
};
