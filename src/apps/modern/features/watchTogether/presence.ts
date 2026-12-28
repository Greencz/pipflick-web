import { getBufferedSeconds } from 'plugins/syncPlay/core/catchUp';

import type { DelayReason, Presence, WatchStatus } from './types';

const TICKS_PER_MS = 10000;
const KEY_NAME = 'watchTogetherKey';
const TICK = 500;
/** How often the others hear from this device while nothing special happens. */
const REPORT_EVERY = 2000;
/** The picture often stands still for a moment after a jump, that is nothing to tell. */
const STALL_MIN = 800;
/** After this long without a word something is wrong with the connection. */
const SILENT_AFTER = 7000;
const GONE_AFTER = 20000;
/** Why somebody fell behind stays interesting while they catch up. */
const REMEMBER_REASON = 15000;
/** When the group's position moves by more than this between two looks, somebody jumped. */
const JUMP_MIN = 2000;
/** Players need a moment to follow a jump. */
const JUMP_SETTLE = 1000;
/** Less than this is together. */
const TOGETHER_SECONDS = 0.7;

export interface StatusReport {
    Key: string
    PositionTicks: number
    When: string
    IsPlaying: boolean
    IsStalled: boolean
    IsBehind: boolean
    BufferedSeconds: number
    /** The part of the film this device waits for, when that is not where it is. */
    WaitsForTicks?: number
}

interface Heard {
    status: WatchStatus
    /** When the device was there, on this device's clock. */
    at: number
    heardAt: number
    reason: DelayReason
    reasonAt: number
}

/** The parts of SyncPlay that know where the group is. */
interface SyncPlayManager {
    getPlaybackCore: () => { getGroupPosition: () => number | null, lastCommand?: { Command: string } | null }
    getPlayerWrapper: () => { currentTime: () => number }
    getTimeSyncCore: () => { localDateToRemote: (date: Date) => Date, remoteDateToLocal: (date: Date) => Date }
}

/** Seconds behind the group, where small differences count as none. */
export const getBehindSeconds = (groupMs: number, positionMs: number) => {
    const seconds = (groupMs - positionMs) / 1000;
    return Math.abs(seconds) < TOGETHER_SECONDS ? 0 : seconds;
};

/** Where a device is now, going by the last time it was heard. */
export const projectPosition = (status: Pick<WatchStatus, 'PositionTicks' | 'IsPlaying' | 'IsStalled'>, elapsedMs: number) => (
    status.PositionTicks / TICKS_PER_MS + (status.IsPlaying && !status.IsStalled ? Math.max(elapsedMs, 0) : 0)
);

/**
 * After a jump a converted film stays where it was until the new part arrives.
 * Until then the device waits for the place the group is at.
 */
export const isWaitingForJump = (positionMs: number, positionBeforeJumpMs: number | null) => (
    positionBeforeJumpMs !== null && Math.abs(positionMs - positionBeforeJumpMs) < JUMP_MIN
);

/** The same after a refresh, or the others would see this device twice for a while. */
const getKey = () => {
    const key = sessionStorage.getItem(KEY_NAME) ?? Math.random().toString(36).slice(2);
    sessionStorage.setItem(KEY_NAME, key);
    return key;
};

/** Tells the group where this device is, and keeps track of where the others are. */
class PresenceTracker {
    private readonly key = getKey();
    private readonly heard = new Map<string, Heard>();
    private readonly listeners = new Set<() => void>();
    private people: Presence[] = [];
    private timer?: ReturnType<typeof setInterval>;
    private stalledSince = 0;
    private lastReport = 0;
    private wasStalled = false;
    private jumpedAt = 0;
    private lastPosition = 0;
    private positionBeforeJump: number | null = null;
    private lastGroup?: { position: number, at: number };
    private send?: (report: StatusReport) => void;
    private manager?: SyncPlayManager;

    getPeople = () => this.people;

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    start(manager: SyncPlayManager, send: (report: StatusReport) => void) {
        this.stop();
        this.manager = manager;
        this.send = send;
        this.timer = setInterval(() => this.tick(), TICK);
    }

    stop() {
        clearInterval(this.timer);
        this.heard.clear();
        this.stalledSince = 0;
        this.wasStalled = false;
        this.lastGroup = undefined;
        this.positionBeforeJump = null;
        this.publish([]);
    }

    receive(status: WatchStatus) {
        if (!this.manager) return;
        const id = status.UserId + status.Key;
        const old = this.heard.get(id);
        const now = Date.now();
        this.heard.set(id, {
            status,
            at: this.manager.getTimeSyncCore().remoteDateToLocal(new Date(status.When)).getTime(),
            heardAt: now,
            reason: status.Reason === 'None' ? old?.reason ?? 'None' : status.Reason,
            reasonAt: status.Reason === 'None' ? old?.reasonAt ?? 0 : now
        });
    }

    private publish(people: Presence[]) {
        if (!people.length && !this.people.length) return;
        this.people = people;
        this.listeners.forEach(listener => {
            listener();
        });
    }

    private tick() {
        const core = this.manager?.getPlaybackCore();
        const groupPosition = core?.getGroupPosition() ?? null;
        const video = document.querySelector<HTMLVideoElement>('.htmlvideoplayer');
        const now = Date.now();

        if (groupPosition === null) {
            this.publish([]);
            return;
        }

        this.noticeJump(groupPosition, now);
        this.lastPosition = this.manager!.getPlayerWrapper().currentTime();
        if (!isWaitingForJump(this.lastPosition, this.positionBeforeJump)) this.positionBeforeJump = null;
        const hasSettled = now - this.jumpedAt >= JUMP_SETTLE;
        if (video && !video.ended && hasSettled) this.report(video, groupPosition, now);

        const runTime = (video?.duration || 0) * 1000;
        const people: Presence[] = [];
        this.heard.forEach((heard, id) => {
            const { status } = heard;
            const age = now - heard.heardAt;
            if (age > GONE_AFTER) {
                this.heard.delete(id);
                return;
            }
            // What was said before a jump says nothing about now
            const isOutdated = heard.at < this.jumpedAt + JUMP_SETTLE;
            const position = isOutdated ? groupPosition : projectPosition(status, now - heard.at);
            people.push({
                key: id,
                userId: status.UserId,
                deviceName: status.DeviceName,
                isMe: status.Key === this.key,
                behindSeconds: getBehindSeconds(groupPosition, position),
                progress: runTime ? Math.min(position / runTime, 1) : 0,
                isStalled: status.IsStalled,
                isSilent: age > SILENT_AFTER,
                reason: now - heard.reasonAt < REMEMBER_REASON ? heard.reason : 'None'
            });
        });
        this.publish(people);
    }

    private noticeJump(position: number, now: number) {
        const last = this.lastGroup;
        this.lastGroup = { position, at: now };
        if (!last) return;
        const change = position - last.position;
        // Anything from standing still to playing on is normal
        if (change > -JUMP_MIN && change < now - last.at + JUMP_MIN) return;
        this.jumpedAt = now;
        this.positionBeforeJump = this.lastPosition;
        this.lastReport = 0;
    }

    private report(video: HTMLVideoElement, groupPosition: number, now: number) {
        if (video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) this.stalledSince = 0;
        else if (!this.stalledSince) this.stalledSince = now;

        const isStalled = !!this.stalledSince && now - this.stalledSince >= STALL_MIN;
        if (isStalled === this.wasStalled && now - this.lastReport < REPORT_EVERY) return;
        this.wasStalled = isStalled;
        this.lastReport = now;

        const position = this.manager!.getPlayerWrapper().currentTime();
        this.send?.({
            Key: this.key,
            PositionTicks: Math.max(Math.round(position * TICKS_PER_MS), 0),
            When: this.manager!.getTimeSyncCore().localDateToRemote(new Date(now)).toISOString(),
            IsPlaying: !video.paused,
            IsStalled: isStalled,
            IsBehind: getBehindSeconds(groupPosition, position) > 0,
            BufferedSeconds: getBufferedSeconds(video),
            WaitsForTicks: this.positionBeforeJump === null ? undefined : Math.max(Math.round(groupPosition * TICKS_PER_MS), 0)
        });
    }
}

export const presence = new PresenceTracker();
