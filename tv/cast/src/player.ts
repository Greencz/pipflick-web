/**
 * Plays what it is told to, and tells the server and whoever sent it how it goes. The messages are those of Jellyfin's receiver
 * (https://github.com/jellyfin/jellyfin-chromecast), so every phone and computer that can send to that one can send to this one.
 */
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { DeviceProfile } from '@jellyfin/sdk/lib/generated-client/models/device-profile';
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';

import { Queue, type Repeat } from './queue';
import type { Screen } from './screen';
import { Failure, type Server, type Wishes } from './server';
import { chooseSource, findSubtitles, getLinesUrl, makeMetadata, makeState, makeStream, type Report, type Stream, TICKS } from './stream';
import type { makeSubtitles } from './subtitles';

/** What somebody chose. The items are only stubs. */
export interface PlayOptions extends Wishes {
    items?: BaseItemDto[]
    startIndex?: number
}

export interface Sender {
    send: (type: string, data?: unknown) => void
}

interface Now {
    /** Of whoever sent it. Somebody with another PipFlick may join meanwhile. */
    server: Server
    item: BaseItemDto
    source: MediaSourceInfo
    stream: Stream
    session?: string
    audio?: number | null
    subtitles?: number | null
    isConverted?: boolean
}

interface Parts {
    context: cast.framework.CastReceiverContext
    manager: cast.framework.PlayerManager
    screen: Screen
    subtitles: ReturnType<typeof makeSubtitles>
    getProfile: (bitrate: number, isBurnedIn: boolean) => DeviceProfile
    sender: Sender
}

const EVERY = 1000;
/** The server stops making a film for whoever is silent for longer. */
const SERVER_EVERY = 5;

export const makePlayer = ({ context, manager, screen, subtitles, getProfile, sender }: Parts) => {
    const queue = new Queue<BaseItemDto>();
    /** Of whoever spoke last, and of whoever chose what is in the queue. */
    let server: Server | undefined;
    let home: Server | undefined;
    let now: Now | undefined;
    /** Where the film was when it last was somewhere, in seconds. The player forgets it as soon as something breaks. */
    let place = 0;
    /** What somebody wished while the film was still on its way. */
    let waiting: Wishes | undefined;
    /** Goes up with everything new that is started, so that an answer to something older is not used any more. */
    let turn = 0;
    let isLoading = false;
    /** Kept here: while something is still on its way, the player says only that. */
    let isPaused = false;
    /** Whether the server and the sender know that this film is on. */
    let isTold = false;
    let count = 0;
    let maxBitrate = 0;
    let isBurnedIn = false;

    const getSeconds = () => {
        if (!isLoading) place = manager.getCurrentTimeSec() || place;
        return place;
    };
    const getDuration = () => (now?.source.RunTimeTicks ?? 0) / TICKS || Math.max(0, manager.getDurationSec() || 0);

    const makeReport = (current: Now, seconds = getSeconds()): Report => {
        const volume = context.getSystemVolume();
        return {
            ItemId: current.item.Id,
            MediaSourceId: current.source.Id,
            PlaySessionId: current.session,
            LiveStreamId: current.source.LiveStreamId,
            PlayMethod: current.stream.method,
            // Anything but a whole number is an error for the server
            PositionTicks: Math.round(seconds * TICKS),
            AudioStreamIndex: current.audio,
            SubtitleStreamIndex: current.subtitles,
            CanSeek: !!current.source.RunTimeTicks,
            IsPaused: isPaused,
            IsMuted: volume?.muted ?? false,
            VolumeLevel: Math.round((volume?.level ?? 1) * 100),
            RepeatMode: queue.repeat
        };
    };

    const tell = (type: string, report = now && makeReport(now)) => {
        if (now && report) sender.send(type, makeState(now.item, now.source, report, queue.next));
    };

    /** Something changed, and both should know at once. */
    const announce = (type: string) => {
        if (!now || isLoading) return;
        const report = makeReport(now);
        tell(type, report);
        void now.server.report('progress', report);
    };

    /** Says goodbye to what is on, if there is something. */
    const finish = (seconds?: number) => {
        if (!now) return;
        if (isTold) {
            const report = makeReport(now, seconds);
            tell('playbackstop', report);
            void now.server.report('stop', report);
        }
        subtitles.set([]);
        isTold = false;
        now = undefined;
    };

    const clear = () => {
        turn++;
        finish();
        waiting = undefined;
        isLoading = false;
        queue.clear();
        manager.stop();
    };

    const stop = () => {
        clear();
        screen.showReady();
    };

    const fail = (err: unknown) => {
        const code = err instanceof Failure ? err.code : 'broken';
        console.error('[cast] failed', code);
        clear();
        screen.showFailed(code, (home ?? server)?.address ?? '');
        if (code === 'unreachable') sender.send('connectionerror');
        else sender.send('playbackerror', code);
    };

    /** Lines that do not come do not stop the film. */
    const loadLines = async (current: Now) => {
        const from = current.server;
        subtitles.set([]);
        const track = findSubtitles(current.source, current.subtitles);
        const url = getLinesUrl(track, from.address);
        if (!url) return;
        try {
            const { lines, later } = await from.getLines(url, current.source.Id!, track!.Index!);
            if (now === current && current.subtitles === track!.Index) subtitles.set(lines, later);
        } catch {
            console.warn('[cast] no subtitles');
        }
    };

    const start = (current: Now) => {
        const report = makeReport(current);
        // The same film in another way is nothing new for the sender
        tell(isTold ? 'playstatechange' : 'playbackstart', report);
        isTold = true;
        void current.server.report('start', report);
    };

    const load = async (from: Server, item: BaseItemDto, wishes: Wishes, isAutoplay: boolean, mine: number) => {
        const bitrate = maxBitrate || await from.measure();
        if (mine !== turn) return undefined;
        // The server looks at the chosen tracks only when it knows of which version they are
        const sourceId = wishes.mediaSourceId || (wishes.audioStreamIndex != null || wishes.subtitleStreamIndex != null ? item.MediaSources?.[0]?.Id : undefined);
        const info = await from.getPlaybackInfo(item.Id!, getProfile(bitrate, isBurnedIn), bitrate, { ...wishes, mediaSourceId: sourceId });
        if (mine !== turn) return undefined;
        if (info.ErrorCode) throw new Failure(info.ErrorCode);
        const source = chooseSource(info.MediaSources ?? []);
        if (!source) throw new Failure('NoCompatibleStream');

        const { address } = from;
        const current: Now = {
            server: from, item, source,
            stream: makeStream(item, source, address, from.token),
            session: info.PlaySessionId,
            audio: source.DefaultAudioStreamIndex,
            subtitles: source.DefaultSubtitleStreamIndex,
            isConverted: wishes.isConverted
        };
        const request = new cast.framework.messages.LoadRequestData();
        const { url, contentType, pieces } = current.stream;
        request.media = {
            contentId: url,
            contentType,
            streamType: source.RunTimeTicks ? 'BUFFERED' : 'LIVE',
            metadata: makeMetadata(item, address),
            ...(source.RunTimeTicks && { duration: source.RunTimeTicks / TICKS }),
            ...(pieces === 'mp4' && { hlsSegmentFormat: 'fmp4', hlsVideoSegmentFormat: 'fmp4' }),
            ...(pieces === 'ts' && { hlsSegmentFormat: 'ts', hlsVideoSegmentFormat: 'mpeg2_ts' })
        };
        request.autoplay = isAutoplay;
        request.currentTime = (wishes.startPositionTicks ?? 0) / TICKS;
        now = current;
        place = request.currentTime;
        try {
            await manager.load(request);
        } catch {
            if (mine === turn) await onBroken();
            return undefined;
        }
        if (mine !== turn) return undefined;
        isLoading = false;
        isPaused = !isAutoplay;
        screen.showFilm();
        screen.setPaused(isPaused);
        void loadLines(current);
        return current;
    };

    const changeWaiting = async () => {
        const wishes = waiting;
        waiting = undefined;
        if (wishes) await change(wishes);
    };

    /** Another track, another quality: the same film goes on at the same place. */
    async function change(wishes: Wishes) {
        if (!now || isLoading) {
            if (isLoading) waiting = { ...waiting, ...wishes };
            return;
        }
        const mine = ++turn;
        const old = now;
        getSeconds();
        isLoading = true;
        screen.setBusy(true);
        screen.wake();
        if (old.stream.method === 'Transcode' && old.session) void old.server.stopConverting(old.session);
        try {
            const current = await load(old.server, old.item, {
                startPositionTicks: Math.round(getSeconds() * TICKS),
                mediaSourceId: old.source.Id,
                audioStreamIndex: old.audio,
                subtitleStreamIndex: old.subtitles,
                isConverted: old.isConverted,
                ...wishes
            }, !isPaused, mine);
            if (!current) return;
            start(current);
            await changeWaiting();
        } catch (err) {
            if (mine === turn) fail(err);
        }
    }

    /** It did not play as it is, though the TV said it can. Before giving up, the server makes something simpler of it. */
    async function onBroken() {
        if (!now || now.isConverted) {
            fail(new Failure('broken'));
            return;
        }
        // The player is at nothing now, but it knows where it was
        const at = place;
        isLoading = false;
        await change({ isConverted: true, startPositionTicks: Math.round(at * TICKS) });
    }

    const playCurrent = async (wishes: Wishes = {}, isNext = false) => {
        const stub = queue.current;
        const from = home;
        if (!stub || !from) return;
        const mine = ++turn;
        finish();
        waiting = undefined;
        isLoading = true;
        manager.pause();
        subtitles.set([]);
        screen.showLoading(stub, from.address, isNext);
        try {
            const item = await from.getItem(stub.Id!);
            if (mine !== turn) return;
            screen.showLoading(item, from.address, isNext);
            const current = await load(from, item, wishes, true, mine);
            if (!current) return;
            start(current);
            await changeWaiting();
        } catch (err) {
            if (mine === turn) fail(err);
        }
    };

    const onEnded = () => {
        const { item } = now!;
        finish(getDuration());
        if (queue.goNext()) {
            void playCurrent({}, true);
            return;
        }
        turn++;
        queue.clear();
        screen.showEnd(item);
    };

    const playItems = async (getAll: () => Promise<BaseItemDto[]>, options: PlayOptions = {}) => {
        const mine = ++turn;
        const from = server!;
        // It may be waiting for something that is not wanted any more
        isLoading = false;
        try {
            const [ first ] = options.items ?? [];
            if (first && !now) screen.showLoading(first, from.address, false);
            const items = await getAll();
            if (mine !== turn) return;
            if (!items.length) throw new Failure('NoCompatibleStream');
            home = from;
            queue.set(items, options.startIndex);
            await playCurrent(options);
        } catch (err) {
            if (mine === turn) fail(err);
        }
    };

    const add = async (items: BaseItemDto[], isNext: boolean) => {
        if (!queue.current) {
            await playItems(() => server!.open(items, false), { items });
            return;
        }
        // Things of two PipFlicks do not go into one row
        if (server!.address !== home?.address) return;
        try {
            const all = await home.open(items, false);
            if (isNext) queue.addNext(all);
            else queue.addLast(all);
        } catch {
            sender.send('connectionerror');
        }
    };

    const setPaused = (newValue: boolean) => {
        isPaused = newValue;
        screen.setPaused(isPaused);
        announce('playstatechange');
    };

    setInterval(() => {
        if (!now || isLoading) return;
        // Whoever pauses while the film is still on its way gets no event for it
        const state = manager.getPlayerState();
        if (state === (isPaused ? 'PLAYING' : 'PAUSED')) setPaused(!isPaused);
        if (state !== 'BUFFERING') screen.setBusy(false);
        const report = makeReport(now);
        screen.setTime(getSeconds(), getDuration(), queue.next, now.server.address);
        tell('playbackprogress', report);
        count = (count + 1) % SERVER_EVERY;
        if (!count) void now.server.report('progress', report);
    }, EVERY);

    manager.addEventListener([ 'PAUSE', 'PLAYING' ], event => {
        // At the end it pauses as well
        if (!now || isLoading || event.ended) return;
        setPaused(event.type === 'PAUSE');
    });
    manager.addEventListener('BUFFERING', event => {
        if (!isLoading) screen.setBusy(event.isBuffering !== false);
    });
    manager.addEventListener([ 'SEEKING', 'SEEKED' ], () => {
        if (!now || isLoading) return;
        screen.setTime(getSeconds(), getDuration(), queue.next, now.server.address);
        screen.wake();
    });
    manager.addEventListener('ERROR', () => {
        if (now && !isLoading) void onBroken();
    });
    manager.addEventListener('MEDIA_FINISHED', event => {
        // Whatever this page ends by itself is over already, or is still loading
        if (!now || isLoading) return;
        if (event.endedReason === 'END_OF_STREAM') onEnded();
        // The remote control of the TV, or another app in the same home
        else if (event.endedReason === 'STOPPED') stop();
    });
    context.addEventListener('systemvolumechanged', () => announce('volumechange'));

    return {
        setServer(newServer: Server) {
            server = newServer;
        },

        setBurnedIn(newValue: boolean) {
            isBurnedIn = newValue;
        },

        setBitrate(bitrate: number) {
            maxBitrate = bitrate;
        },

        /** For whoever comes while something is on already. */
        greet() {
            if (now && !isLoading) tell('playbackstart');
            else if (!isLoading && !queue.current && document.body.dataset.view !== 'failed') screen.showReady();
        },

        play: (options: PlayOptions) => playItems(() => server!.open(options.items ?? [], true), options),
        shuffle: (item: BaseItemDto) => playItems(() => server!.shuffle(item)),
        playSimilar: (item: BaseItemDto) => playItems(() => server!.getSimilar(item)),
        add,
        stop,

        next() {
            if (queue.goNext(true)) void playCurrent({}, true);
        },

        previous() {
            if (queue.goBack()) void playCurrent();
        },

        pause: () => manager.pause(),
        unpause: () => manager.play(),
        toggle: () => (isPaused ? manager.play() : manager.pause()),

        seek(seconds: number) {
            if (now && !isLoading && now.source.RunTimeTicks) manager.seek(Math.min(Math.max(0, seconds), getDuration()));
        },

        setAudio: (index: number) => change({ audioStreamIndex: index }),

        setSubtitles(index: number) {
            if (!now || isLoading) {
                void change({ subtitleStreamIndex: index });
                return;
            }
            const isDrawnByServer = (i?: number | null) => findSubtitles(now!.source, i)?.DeliveryMethod === 'Encode';
            if (isDrawnByServer(now.subtitles) || isDrawnByServer(index)) {
                void change({ subtitleStreamIndex: index });
                return;
            }
            now.subtitles = index;
            void loadLines(now);
            announce('playstatechange');
        },

        changeBitrate(bitrate: number) {
            maxBitrate = bitrate;
            void change({});
        },

        setRepeat(mode: Repeat) {
            queue.repeat = mode;
            announce('repeatmodechange');
        },

        /** Only when nobody watches anything. */
        async showItem(id: string) {
            const from = server!;
            const mine = turn;
            if (now || isLoading || queue.current) return;
            const item = await from.getItem(id).catch(() => undefined);
            if (item && mine === turn) screen.showAbout(item, from.address);
        }
    };
};

export type Player = ReturnType<typeof makePlayer>;
