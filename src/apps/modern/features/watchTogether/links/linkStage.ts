import { playbackManager } from 'components/playback/playbackmanager';
import { pluginManager } from 'components/pluginManager';
import { appRouter } from 'components/router/appRouter';
import { getSavedVolume, saveVolume } from 'components/htmlMediaHelper';
import { PluginType } from 'constants/pluginType';
import { history } from 'RootAppRouter';
import { isWriting } from 'scripts/writing';

import { getChat, setChatPlace } from '../chat';
import { type Address, getUsableAddress, readAddress } from './address';
import { createPlayer } from './players';
import type { LinkPlayer, SpeedSteps } from './players/types';
import { getProblem, type HoldReason, type LinkProblem, type WatchLink } from './types';

const TICKS_PER_MS = 10000;
const TICK = 100;
const TIME_UPDATE_EVERY = 250;
/** Milliseconds the picture may stand still before the others hear about it. */
const STILL_SHOWN = 1200;
const STILL_ANNOUNCED = 2000;
/** YouTube tells its time every quarter to half a second. */
const MOVED_WITHIN = 800;
/** Milliseconds in which a change of the player is the answer to our own command. */
const OWN_COMMAND = 1500;
/** Paused and this close is good enough, a jump would only load again. */
const CLOSE_ENOUGH = 250;
const END_ZONE = 1500;
/** Milliseconds in which the page of the player has to be there. It is loaded when it opens for the first time. */
const SHOW_TIMEOUT = 30000;
const SHOW_SETTLE = 60;
/** Nobody presses Back this fast after the page is there. Milliseconds. */
const TAKEN_DELAY = 300;

export type StagePhase = 'closed' | 'loading' | 'starting' | 'playing' | 'ended' | 'error' | 'blocked' | 'hidden';

export interface StageState {
    phase: StagePhase
    link?: WatchLink
    problem?: LinkProblem
    /** Why the picture stands still, as far as the others are concerned. */
    hold?: HoldReason
    isPaused: boolean
    isEmbedded: boolean
    volume: number
    isMuted: boolean
}

/** What the strip with the people needs to know about the picture on this device. */
export interface StagePicture {
    groupMs: number
    positionMs: number
    durationMs: number
    isPlaying: boolean
    isStill: boolean
    hasEnded: boolean
    bufferedSeconds: number
    reason: HoldReason | 'None'
}

/** How the group hears about the player, see plugins/syncPlay/ui/players/LinkPlayer.js */
export interface StageListener {
    onPlaybackStart: (player: unknown, state: unknown) => void
    onPlaybackStop: (stopInfo: unknown) => void
    onPause: () => void
    onUnpause: () => void
    onReady: () => void
    onHold: (isAd: boolean) => void
    onTimeUpdate: (event: unknown, data: { currentTime: Date, currentPosition: number }) => void
}

const sleep = (ms: number) => new Promise(resolve => {
    setTimeout(resolve, ms);
});

const waitUntil = async (condition: () => boolean, timeout: number) => {
    const end = Date.now() + timeout;
    while (!condition() && Date.now() < end) await sleep(30);
    return condition();
};

const isEmbed = (kind: WatchLink['Kind']) => kind === 'YouTube' || kind === 'Vimeo';

const isAt = (path: string) => window.location.hash.startsWith(`#${path}`);

/** The page of the player. */
export const STAGE_PATH = '/watch';
/** Pages that make room by themselves. */
const PASSING_PATHS = [ '/video', '/login' ];

/**
 * Plays an address for the group. The film player and its page stay out of it, because nothing may lie
 * on top of the players of video sites.
 */
class LinkStage {
    /** The name by which the group finds the way to talk to it. */
    readonly id = 'linkstage';
    listener?: StageListener;
    /** Looks up addresses of the group, set by watchTogether. */
    getLinks: (ids: string[]) => Promise<WatchLink[]> = () => Promise.resolve([]);
    /** Told by whoever knows it first, because the server never looks at the address itself. */
    onRunTime?: (link: WatchLink, runTimeTicks: number) => void;
    /** Somebody went elsewhere before the page was there. */
    onLeft?: () => void;

    private state: StageState = {
        phase: 'closed', isPaused: true, isEmbedded: false, volume: Number(getSavedVolume()), isMuted: false
    };
    private readonly listeners = new Set<() => void>();
    private place?: HTMLElement;
    private player?: LinkPlayer;
    private address?: Address;
    /** It was given with http, which this page can't load. */
    private isUpgraded = false;
    /** Changes with every address, so that what belongs to an older one can give up. */
    private run = 0;
    private timer?: ReturnType<typeof setInterval>;
    private getGroupMs: () => number = () => 0;
    private onStarted?: () => void;

    private wantsPlay = false;
    private commandAt = 0;
    private lastRealTime = -1;
    private movedAt = 0;
    private lastTimeUpdate = 0;
    private announced?: 'Ad' | 'Connection';
    private pendingSeek?: { ms: number, at: number };
    private isIgnored = false;
    private isLeaving = false;
    private isOpening = false;

    getState = () => this.state;

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    private setState(changes: Partial<StageState>) {
        const keys = Object.keys(changes) as (keyof StageState)[];
        if (keys.every(key => this.state[key] === changes[key])) return;
        this.state = { ...this.state, ...changes };
        this.listeners.forEach(listener => {
            listener();
        });
    }

    private get manager() {
        return pluginManager.firstOfType(PluginType.SyncPlay)?.instance?.Manager;
    }

    /** Where the player goes. The page calls it when it is there, and without anything when it leaves. */
    setPlace(place?: HTMLElement) {
        this.place = place;
    }

    isOpen() {
        return this.state.phase !== 'closed';
    }

    /** Whether it follows what the group does. */
    isActive() {
        return this.state.phase === 'playing' || this.state.phase === 'ended';
    }

    /** Opens an address. Calls back when the picture runs, which can take a while with an advertisement. */
    async open(link: WatchLink, getGroupMs: () => number, onStarted: () => void) {
        if (this.state.link?.Id === link.Id && this.isActive() && this.state.phase !== 'ended') {
            this.getGroupMs = getGroupMs;
            onStarted();
            return;
        }

        const run = ++this.run;
        this.dropPlayer();
        this.getGroupMs = getGroupMs;
        this.onStarted = onStarted;
        const { address } = readAddress(link.Url);
        const usable = address && getUsableAddress(address);
        this.address = usable?.address;
        this.isUpgraded = !!usable?.isUpgraded;
        this.wantsPlay = true;
        const isEmbedded = isEmbed(link.Kind);
        this.setState({ phase: 'loading', link, problem: undefined, hold: undefined, isPaused: false, isEmbedded });

        const { place: chatPlace } = getChat();
        await this.closeFilm();
        if (run !== this.run) return;
        if (this.manager?.currentPlayer !== this) this.manager?.bindToPlayer(this);
        const page = await this.showPage(run);
        if (run !== this.run) return;
        if (page === 'left') {
            this.onLeft?.();
            return;
        }
        if (page === 'missing') {
            this.fail('Unknown');
            return;
        }
        // On a phone the page of the film takes the chat with it. Whoever is writing there goes on
        if (chatPlace !== 'closed' && getChat().place === 'closed' && isWriting()) setChatPlace(chatPlace, true);

        // A video site may only start by itself while people can see it
        if (isEmbedded && document.hidden) {
            this.setState({ phase: 'hidden' });
            this.ignoreMe(true);
            return;
        }
        await this.start(run);
    }

    /**
     * Opens the page of the player and waits for it. The panel it was started from closes at the same time, and
     * the page may still have to be loaded. Whoever goes elsewhere meanwhile stays there.
     */
    private async showPage(run: number): Promise<'there' | 'left' | 'missing'> {
        this.isOpening = true;
        let last = history.location;
        let from = last.pathname;
        let hasLeft = false;
        let shownAt = 0;
        /** Once is enough. Whoever goes back again means it. */
        let hasReopened = false;
        const stopListening = history.listen(({ action, location }) => {
            // The router also tells about pages that are still loading
            if (location === last) return;
            const before = last.pathname;
            const path = location.pathname;
            last = location;
            if (path === STAGE_PATH) {
                shownAt = Date.now();
                return;
            }
            // A step back that was meant for something else
            if (action === 'POP' && before === STAGE_PATH && path === from && !hasReopened && Date.now() - shownAt < TAKEN_DELAY) {
                hasReopened = true;
                return;
            }
            const isElsewhere = path !== from && !PASSING_PATHS.includes(from);
            if (action !== 'REPLACE' && (isElsewhere || (action === 'POP' && before === STAGE_PATH))) hasLeft = true;
            from = path;
        });
        const isThere = () => !!this.place && isAt(STAGE_PATH);
        const isOver = () => hasLeft || run !== this.run;
        const end = Date.now() + SHOW_TIMEOUT;
        const wait = (condition: () => boolean) => waitUntil(() => isOver() || condition(), end - Date.now());

        try {
            while (Date.now() < end && !isOver()) {
                await wait(() => !history.isBusy);
                if (isOver()) break;
                // It resolves as soon as anything moves, so what counts is where that leads
                if (!isAt(STAGE_PATH)) await Promise.race([ appRouter.show(STAGE_PATH), sleep(end - Date.now()) ]);
                await sleep(SHOW_SETTLE);
                await wait(() => isThere() || (!history.isBusy && !isAt(STAGE_PATH)));
                await sleep(SHOW_SETTLE);
                if (!isOver() && isThere()) return 'there';
            }
            return hasLeft ? 'left' : 'missing';
        } finally {
            stopListening();
            this.isOpening = false;
        }
    }

    private async start(run: number) {
        const { link } = this.state;
        if (!link || !this.place) return;
        this.setState({ phase: 'loading', problem: undefined, hold: undefined });
        if (!this.address) {
            this.fail('Unknown');
            return;
        }

        const player = createPlayer(link.Kind, {
            onBlocked: () => run === this.run && this.onBlocked(),
            onProblem: problem => run === this.run && this.fail(problem),
            onEnded: () => run === this.run && this.onEnded(),
            onOwnSeek: ms => run === this.run && this.state.phase === 'playing' && this.manager?.getController().seek(Math.round(ms * TICKS_PER_MS))
        });
        this.player = player;
        clearInterval(this.timer);
        this.timer = setInterval(() => this.tick(), TICK);

        try {
            await player.load(this.place, this.address, this.getGroupMs());
        } catch (err) {
            if (run !== this.run) return;
            const problem = getProblem(err) ?? 'Unknown';
            console.warn('[LinkStage] cannot play', problem);
            this.fail(problem);
            return;
        }
        if (run !== this.run || this.state.phase !== 'loading') return;

        player.setVolume(this.state.volume, this.state.isMuted);
        this.lastRealTime = -1;
        this.movedAt = Date.now();
        this.commandAt = Date.now();
        this.setState({ phase: 'starting' });
        player.play();
    }

    /** The film, if there is one, makes room. */
    private async closeFilm() {
        // Also one that is only on its way
        playbackManager.cancelStart();
        const film = playbackManager.getCurrentPlayer();
        if (film) {
            await Promise.resolve(playbackManager.stop(film)).catch(() => { /* it was over already */ });
            await waitUntil(() => !isAt('/video'), 600);
            film.destroy?.();
        }
        if (isAt('/video')) {
            await appRouter.back(true);
            await waitUntil(() => !isAt('/video'), 2000);
        }
    }

    private dropPlayer() {
        clearInterval(this.timer);
        this.timer = undefined;
        this.player?.destroy();
        this.player = undefined;
        this.announced = undefined;
        this.pendingSeek = undefined;
        this.onStarted = undefined;
        if (this.isIgnored) this.ignoreMe(false);
    }

    private closing?: Promise<void>;

    /** Whether its page is still going away. */
    get isClosing() {
        return !!this.closing;
    }

    /** Ends it here, because the group goes on with a film or this device leaves the group. */
    close(): Promise<void> {
        if (this.isOpen()) {
            const closing = this.closeNow().finally(() => {
                if (this.closing === closing) this.closing = undefined;
            });
            this.closing = closing;
        }
        return this.closing ?? Promise.resolve();
    }

    private async closeNow() {
        const run = ++this.run;
        this.dropPlayer();
        this.listener?.onPlaybackStop({});
        this.setState({ phase: 'closed', link: undefined, problem: undefined, hold: undefined });
        this.release();
        if (isAt(STAGE_PATH) && !this.isLeaving) {
            this.isLeaving = true;
            // Opened by a refresh, there is no page to go back to
            await Promise.race([ appRouter.back(true), sleep(1500) ]);
            // Another address can have opened in the meantime
            if (isAt(STAGE_PATH) && run === this.run) await appRouter.goHome();
            this.isLeaving = false;
        }
    }

    /** Gives the group back to the player of films. */
    private release() {
        const { manager } = this;
        if (manager?.currentPlayer === this) manager.bindToPlayer(playbackManager.getCurrentPlayer() ?? null);
    }

    /** The page is about to go away by itself. */
    get isGoingAway() {
        return this.isLeaving || this.isOpening;
    }

    private ignoreMe(isIgnored: boolean) {
        this.isIgnored = isIgnored;
        const { manager } = this;
        if (!manager?.isSyncPlayEnabled()) return;
        manager.getApiClient().requestSyncPlaySetIgnoreWait({ IgnoreWait: isIgnored });
    }

    private fail(problem: LinkProblem) {
        if (this.state.phase === 'error') return;
        this.setState({ phase: 'error', problem: this.isUpgraded ? 'Insecure' : problem, hold: 'Error' });
        this.player?.pause();
        // The others see it and decide. They do not have to, after a while the group goes on by itself
    }

    private onBlocked() {
        if (this.state.phase !== 'starting' && this.state.phase !== 'playing') return;
        this.setState({ phase: 'blocked', hold: 'Blocked' });
        this.ignoreMe(true);
    }

    /** The tap the browser wanted. Has to start the player right away, or it does not count. */
    tapToJoin = () => {
        this.commandAt = Date.now();
        this.movedAt = Date.now();
        this.wantsPlay = true;
        this.player?.play();
        const groupMs = this.getGroupMs();
        if (groupMs > CLOSE_ENOUGH) this.seek(groupMs);
        this.ignoreMe(false);
        this.setState({ phase: 'starting', hold: undefined });
    };

    retry = () => {
        const { link } = this.state;
        if (!link) return;
        const { onStarted, getGroupMs } = this;
        this.setState({ phase: 'loading' });
        void this.open(link, getGroupMs, onStarted ?? (() => this.listener?.onReady()));
    };

    /** The page is visible again. */
    onVisible() {
        if (document.hidden) return;
        if (this.state.phase === 'hidden') {
            this.ignoreMe(false);
            void this.start(this.run);
            return;
        }
        if (this.state.phase !== 'playing' || !this.isIgnored) return;
        // The phone stopped it in the background
        this.ignoreMe(false);
        this.movedAt = Date.now();
        if (!this.wantsPlay) return;
        this.play();
        this.seek(this.getGroupMs());
    }

    private onEnded() {
        const { phase } = this.state;
        if (phase !== 'playing' && phase !== 'starting') return;
        this.setState({ phase: 'ended', hold: undefined });
        const { manager, onStarted } = this;
        if (!manager) return;
        if (phase === 'starting') {
            // It was over when this device came back
            this.wantsPlay = false;
            this.onStarted = undefined;
            this.listener?.onPlaybackStart(this, {});
            onStarted?.();
            return;
        }
        const queue = manager.getQueueCore();
        const isLast = queue.getCurrentPlaylistIndex() >= queue.getPlaylist().length - 1 && queue.getRepeatMode() === 'RepeatNone';
        if (isLast) manager.getApiClient().requestSyncPlayPause();
        else manager.getController().nextItem();
    }

    private tick() {
        const { manager, player } = this;
        const { phase } = this.state;
        // The film player reports that it is gone some time after it is
        if (manager?.isSyncPlayEnabled() && manager.currentPlayer !== this) manager.bindToPlayer(this);

        // They used the button inside of the picture
        if (phase === 'blocked' && player?.getState() === 'playing') {
            this.tapToJoin();
        } else if (phase === 'error' && !this.isIgnored && manager?.isPlaying()) {
            // The others went on, so they do not have to wait for this device after the next jump either
            this.ignoreMe(true);
        } else if (player && (phase === 'starting' || phase === 'playing')) {
            // Before anybody hears where in the broadcast this device is, because that is weeks after its beginning
            if (player.isLive?.()) this.fail('Live');
            else this.watch(player, phase, Date.now());
        }
    }

    /** Looks whether the picture moves. No player says that an advertisement is on. */
    private watch(player: LinkPlayer, phase: StagePhase, now: number) {
        const realTime = player.getRealTime();
        const playerState = player.getState();
        const isRunning = playerState === 'playing' && realTime > this.lastRealTime && this.lastRealTime >= 0;
        if (isRunning || !this.wantsPlay) this.movedAt = now;
        this.lastRealTime = realTime;

        if (this.noticeOwnControls(playerState, now)) return;

        if (isRunning) this.onMoving(phase);
        else this.onStill(playerState, now - this.movedAt);

        if (phase === 'playing' && !this.state.hold && now - this.lastTimeUpdate >= TIME_UPDATE_EVERY && now - this.movedAt < MOVED_WITHIN) {
            this.lastTimeUpdate = now;
            this.listener?.onTimeUpdate({ type: 'timeupdate' }, { currentTime: new Date(), currentPosition: this.getTime() });
        }
    }

    /** A tap on the picture of a video site or a key of a headset stops it only here, so the group has to hear about it. */
    private noticeOwnControls(playerState: string, now: number) {
        if (this.state.phase !== 'playing' || this.state.hold || now - this.commandAt < OWN_COMMAND) return false;
        if (playerState === 'paused' && this.wantsPlay) {
            if (document.hidden) {
                if (!this.isIgnored) this.ignoreMe(true);
                return true;
            }
            // Ask once and give the answer time to arrive
            this.commandAt = now;
            this.manager?.getController().pause();
            return true;
        }
        if (playerState === 'playing' && !this.wantsPlay) {
            this.pause();
            this.manager?.getController().unpause();
            return true;
        }
        return false;
    }

    private onMoving(phase: StagePhase) {
        this.pendingSeek = undefined;
        this.setState({ hold: undefined });
        if (phase === 'starting') {
            this.begin();
            return;
        }
        if (this.announced || this.isSettling) {
            this.announced = undefined;
            this.isSettling = false;
            this.listener?.onReady();
        }
    }

    /** After a jump the group wants to know when the picture is there. */
    private isSettling = false;

    private begin() {
        const { link } = this.state;
        const { onStarted } = this;
        this.announced = undefined;
        this.onStarted = undefined;
        this.isSettling = false;
        this.setState({ phase: 'playing' });
        this.reportRunTime(link);
        this.listener?.onPlaybackStart(this, {});

        // Back to where the group waits. The start only had to show that it runs
        this.pause();
        const groupMs = this.getGroupMs();
        if (Math.abs(this.getTime() - groupMs) > CLOSE_ENOUGH) this.seek(groupMs);
        if (onStarted) onStarted();
        else this.listener?.onReady();
    }

    private onStill(playerState: string, stillFor: number) {
        if (!this.wantsPlay || stillFor < STILL_SHOWN || document.hidden) return;
        // Nobody says which of the two it is. With an empty buffer in the middle of a video it is most likely the connection
        const isEmpty = this.state.phase === 'playing' && playerState === 'buffering' && this.getBufferedSeconds() < 1;
        const reason = this.player?.hasAds && !isEmpty ? 'Ad' : 'Connection';
        this.setState({ hold: reason });
        if (stillFor < STILL_ANNOUNCED || this.announced === reason) return;
        this.announced = reason;
        this.listener?.onHold(reason === 'Ad');
    }

    private reportRunTime(link?: WatchLink) {
        const duration = this.getDuration();
        if (link && !link.RunTimeTicks && duration >= 1000) this.onRunTime?.(link, Math.round(duration * TICKS_PER_MS));
    }

    play() {
        if (this.state.phase === 'ended') return;
        this.commandAt = Date.now();
        this.movedAt = Date.now();
        this.wantsPlay = true;
        this.player?.play();
        this.setState({ isPaused: false });
        this.listener?.onUnpause();
    }

    pause() {
        this.commandAt = Date.now();
        this.wantsPlay = false;
        this.setState({ isPaused: true, hold: undefined });
        if (this.state.phase !== 'ended') this.player?.pause();
        this.listener?.onPause();
    }

    seek(ms: number) {
        const duration = this.getDuration();
        const target = Math.max(duration ? Math.min(ms, duration) : ms, 0);
        if (this.state.phase === 'ended') {
            if (duration && target > duration - END_ZONE) return;
            this.setState({ phase: 'playing' });
        }
        this.commandAt = Date.now();
        this.movedAt = Date.now();
        if (!this.wantsPlay && Math.abs(this.getTime() - target) < CLOSE_ENOUGH) return;
        this.isSettling = this.wantsPlay;
        this.lastRealTime = -1;
        this.pendingSeek = { ms: target, at: Date.now() };
        this.player?.seek(target);
    }

    isPlaying() {
        return this.wantsPlay;
    }

    /** Players of video sites tell the old time until the jump is done, and while paused even longer. */
    getTime() {
        return this.pendingSeek?.ms ?? this.player?.getTime() ?? 0;
    }

    getDuration() {
        return this.player?.getDuration() || (this.state.link?.RunTimeTicks ?? 0) / TICKS_PER_MS;
    }

    getLinkId() {
        return this.state.link?.Id;
    }

    get speedSteps(): SpeedSteps {
        return this.player?.speedSteps ?? 'none';
    }

    getBufferedSeconds() {
        return this.player?.getBufferedSeconds() ?? 0;
    }

    getRate() {
        return this.player?.getRate() ?? 1;
    }

    setRate(rate: number) {
        this.player?.setRate(rate);
    }

    setVolume(volume: number, isMuted: boolean) {
        this.setState({ volume, isMuted });
        saveVolume(volume);
        this.player?.setVolume(volume, isMuted);
    }

    getPicture(): StagePicture | undefined {
        const { phase, hold } = this.state;
        if (phase === 'closed') return undefined;
        const groupMs = this.getGroupMs();
        const isStarted = this.isActive();
        return {
            groupMs,
            positionMs: isStarted ? this.getTime() : groupMs,
            durationMs: this.getDuration(),
            isPlaying: this.wantsPlay && isStarted,
            isStill: !!hold || (!isStarted && phase !== 'hidden'),
            hasEnded: phase === 'ended',
            bufferedSeconds: this.getBufferedSeconds(),
            reason: hold ?? 'None'
        };
    }
}

export const linkStage = new LinkStage();
