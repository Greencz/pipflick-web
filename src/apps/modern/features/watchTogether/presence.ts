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
/** This device hears its own reports too. Without them for this long, nothing it knows about the others is new. */
const DEAF_AFTER = 4000;
/** A device that was closed and replaced by another one of the same person. */
const REPLACED_AFTER = 20000;
/** The server has given up on it long before. */
const GONE_AFTER = 90000;
/** When the picture stands still for this long, the group perhaps waits for somebody. */
const STAND_MIN = 1500;
/** How often to ask for whom, and until when. The server waits for half a minute. */
const ASK_EVERY = 2000;
const ASK_UNTIL = 40000;
/** Why somebody fell behind stays interesting while they catch up. */
const REMEMBER_REASON = 15000;
/** When the group's position moves by more than this between two looks, somebody jumped. */
const JUMP_MIN = 2000;
/** Players need a moment to follow a jump. */
const JUMP_SETTLE = 1000;
/** After a pause or a start the group's position moves before anybody was heard again, so a small difference has to last. */
const SMALL_SECONDS = 3;
const SMALL_MIN = 2000;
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
    /** Why it stands still, when this device knows it better than the server. */
    Reason?: DelayReason
}

/** The picture on this device. */
interface Picture {
    /** Where the group is, as long as it has not said so itself. */
    groupMs?: number
    /** Where this device is, when the player itself can not tell yet. */
    positionMs?: number
    durationMs: number
    isPlaying: boolean
    isStill: boolean
    hasEnded: boolean
    bufferedSeconds: number
    reason?: DelayReason
}

interface Heard {
    status: WatchStatus
    /** When the device was there, on this device's clock. */
    at: number
    heardAt: number
    reason: DelayReason
    reasonAt: number
    /** Since when it is somewhere else than the group. */
    apartSince?: number
}

/** The parts of SyncPlay that know where the group is. */
interface SyncPlayManager {
    getPlaybackCore: () => { getGroupPosition: () => number | null, lastCommand?: { Command: string } | null }
    getPlayerWrapper: () => { currentTime: () => number, getPicture?: () => Picture | undefined }
    getTimeSyncCore: () => { localDateToRemote: (date: Date) => Date, remoteDateToLocal: (date: Date) => Date }
}

/** Seconds behind the group, where small differences count as none. */
export const getBehindSeconds = (groupMs: number, positionMs: number) => {
    const seconds = (groupMs - positionMs) / 1000;
    return Math.abs(seconds) < TOGETHER_SECONDS ? 0 : seconds;
};

/** When everybody is ahead, it is the plan of the group that is late. Then only the differences between the people count. */
export const leaveOutCommonLead = <T extends Pick<Presence, 'behindSeconds'>>(people: T[]): T[] => {
    const common = Math.max(...people.map(person => person.behindSeconds));
    if (people.length < 2 || common >= 0) return people;
    return people.map(person => {
        const behindSeconds = person.behindSeconds - common;
        return { ...person, behindSeconds: Math.abs(behindSeconds) < TOGETHER_SECONDS ? 0 : behindSeconds };
    });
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

/**
 * Somebody who is still starting is nowhere yet. The player would say 0:00,
 * and the others would read that they are an hour behind.
 */
export const getOwnPosition = (picture: { positionMs?: number } | undefined, playerMs: number) => picture?.positionMs ?? playerMs;

/** The film, unless something else is playing that knows about itself. */
const getPicture = (manager: SyncPlayManager): Picture | undefined => {
    const wrapper = manager.getPlayerWrapper();
    if (wrapper.getPicture) return wrapper.getPicture();
    const video = document.querySelector<HTMLVideoElement>('.htmlvideoplayer');
    return video ? {
        durationMs: (video.duration || 0) * 1000,
        isPlaying: !video.paused,
        isStill: video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA,
        hasEnded: video.ended,
        bufferedSeconds: getBufferedSeconds(video)
    } : undefined;
};

/** The same after a refresh and in every tab, of which only one watches. Or the others would see this device twice for a while. */
const getKey = () => {
    const key = localStorage.getItem(KEY_NAME) ?? Math.random().toString(36).slice(2);
    localStorage.setItem(KEY_NAME, key);
    return key;
};

/** Tells the group where this device is, and keeps track of where the others are. */
export class PresenceTracker {
    private readonly key = getKey();
    private readonly heard = new Map<string, Heard>();
    private readonly listeners = new Set<() => void>();
    private people: Presence[] = [];
    private timer?: ReturnType<typeof setInterval>;
    private stalledSince = 0;
    private lastReport = 0;
    private wasStalled = false;
    private lastReason?: DelayReason;
    private jumpedAt = 0;
    private lastPosition = 0;
    private positionBeforeJump: number | null = null;
    private lastGroup?: { position: number, at: number };
    private isStanding = false;
    private standingSince = 0;
    private lastAsked = 0;
    private lastCommand?: { Command: string } | null;
    private send?: (report: StatusReport) => void;
    private askWhoIsMissing?: () => void;
    private manager?: SyncPlayManager;

    getPeople = () => this.people;

    /** The picture stands still, for longer than a jump takes. */
    getIsStanding = () => this.isStanding;

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    start(manager: SyncPlayManager, send: (report: StatusReport) => void, askWhoIsMissing: () => void) {
        this.stop();
        this.askWhoIsMissing = askWhoIsMissing;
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
        this.isStanding = false;
        this.standingSince = 0;
        this.publish([]);
    }

    /** Forgets those who left. When they come back, what they said before is old. */
    keepOnly(userIds: string[]) {
        this.heard.forEach(({ status }, id) => {
            if (status.Key !== this.key && !userIds.includes(status.UserId)) this.heard.delete(id);
        });
    }

    /** Nothing plays here yet, because somebody is writing. Whoever watches sees why this person is missing. */
    reportWriting(groupMs: number, isPlaying: boolean) {
        if (!this.manager) return;
        this.send?.({
            Key: this.key,
            PositionTicks: Math.max(Math.round(groupMs * TICKS_PER_MS), 0),
            When: this.manager.getTimeSyncCore().localDateToRemote(new Date()).toISOString(),
            IsPlaying: isPlaying,
            IsStalled: false,
            IsBehind: false,
            BufferedSeconds: 0,
            Reason: 'Writing'
        });
    }

    receive(status: WatchStatus) {
        if (!this.manager) return;
        const id = status.UserId + status.Key;
        const old = this.heard.get(id);
        const now = Date.now();
        // Whoever came in is there, and nothing explains it any more
        const isKept = status.Reason === 'None' && old?.reason !== 'Writing';
        this.heard.set(id, {
            status,
            at: this.manager.getTimeSyncCore().remoteDateToLocal(new Date(status.When)).getTime(),
            heardAt: now,
            reason: isKept ? old?.reason ?? 'None' : status.Reason,
            reasonAt: isKept ? old?.reasonAt ?? 0 : now,
            apartSince: old?.apartSince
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
        const picture = this.manager && getPicture(this.manager);
        const groupPosition = core?.getGroupPosition() ?? picture?.groupMs ?? null;
        const now = Date.now();

        if (groupPosition === null) {
            this.publish([]);
            return;
        }

        this.noticeJump(groupPosition, now);
        this.lastPosition = getOwnPosition(picture, this.manager!.getPlayerWrapper().currentTime());
        if (!isWaitingForJump(this.lastPosition, this.positionBeforeJump)) this.positionBeforeJump = null;
        const hasSettled = now - this.jumpedAt >= JUMP_SETTLE;
        if (picture && !picture.hasEnded && hasSettled) this.report(picture, groupPosition, now);
        this.noticeStanding(!!picture && !picture.hasEnded && (!picture.isPlaying || picture.isStill), core?.lastCommand, now);

        const runTime = picture?.durationMs ?? 0;
        const people: Presence[] = [];
        const ownHeardAt = [ ...this.heard.values() ].find(({ status }) => status.Key === this.key)?.heardAt;
        const ownAge = ownHeardAt === undefined ? undefined : now - ownHeardAt;
        this.heard.forEach((heard, id) => {
            const { status } = heard;
            const age = now - heard.heardAt;
            const isReplaced = () => [ ...this.heard.values() ].some(other => other.status.UserId === status.UserId && other.heardAt > heard.heardAt);
            if (age > GONE_AFTER || (age > REPLACED_AFTER && isReplaced())) {
                this.heard.delete(id);
                return;
            }
            // What was said before a jump says nothing about now
            const isOutdated = heard.at < this.jumpedAt + JUMP_SETTLE;
            const position = isOutdated ? groupPosition : projectPosition(status, now - heard.at);
            const isMe = status.Key === this.key;
            // Without a connection, what this device last heard about the others says nothing
            const isKnown = isMe || ownAge === undefined || ownAge < DEAF_AFTER;
            people.push({
                key: id,
                userId: status.UserId,
                deviceName: status.DeviceName,
                isMe,
                behindSeconds: isKnown && status.Reason !== 'Writing' ? this.getLasting(heard, getBehindSeconds(groupPosition, position), now) : 0,
                progress: runTime ? Math.min(position / runTime, 1) : 0,
                isStalled: isKnown && status.IsStalled,
                isSilent: isKnown && age > SILENT_AFTER,
                reason: isKnown && now - heard.reasonAt < REMEMBER_REASON ? heard.reason : 'None'
            });
        });
        this.publish(leaveOutCommonLead(people));
    }

    /** The seconds behind the group, once they are worth telling. */
    private getLasting(heard: Heard, seconds: number, now: number) {
        if (!seconds) heard.apartSince = undefined;
        else heard.apartSince ??= now;
        return seconds && (Math.abs(seconds) >= SMALL_SECONDS || now - heard.apartSince! >= SMALL_MIN) ? seconds : 0;
    }

    /** Only the server knows for whom it waits, and somebody without a connection can't say it. */
    private noticeStanding(isStill: boolean, command: { Command: string } | null | undefined, now: number) {
        if (!isStill) {
            // The last answer said that somebody is missing
            if (this.isStanding) this.askWhoIsMissing?.();
            this.standingSince = 0;
        } else if (!this.standingSince || command !== this.lastCommand) {
            this.standingSince = now;
        }
        this.lastCommand = command;
        const time = this.standingSince ? now - this.standingSince : 0;
        this.isStanding = isStill && (this.isStanding || time >= STAND_MIN);
        if (!this.isStanding || time > ASK_UNTIL || now - this.lastAsked < ASK_EVERY) return;
        this.lastAsked = now;
        this.askWhoIsMissing?.();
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

    private report(picture: Picture, groupPosition: number, now: number) {
        if (!picture.isStill) this.stalledSince = 0;
        else if (!this.stalledSince) this.stalledSince = now;

        const isStalled = !!this.stalledSince && now - this.stalledSince >= STALL_MIN;
        const reason = isStalled && picture.reason !== 'None' ? picture.reason : undefined;
        if (isStalled === this.wasStalled && reason === this.lastReason && now - this.lastReport < REPORT_EVERY) return;
        this.wasStalled = isStalled;
        this.lastReason = reason;
        this.lastReport = now;

        const position = this.lastPosition;
        this.send?.({
            Key: this.key,
            PositionTicks: Math.max(Math.round(position * TICKS_PER_MS), 0),
            When: this.manager!.getTimeSyncCore().localDateToRemote(new Date(now)).toISOString(),
            IsPlaying: picture.isPlaying,
            IsStalled: isStalled,
            IsBehind: getBehindSeconds(groupPosition, position) > 0,
            BufferedSeconds: picture.bufferedSeconds,
            WaitsForTicks: this.positionBeforeJump === null ? undefined : Math.max(Math.round(groupPosition * TICKS_PER_MS), 0),
            Reason: reason
        });
    }
}

export const presence = new PresenceTracker();
