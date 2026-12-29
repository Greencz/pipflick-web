import { useSyncExternalStore } from 'react';

import { finishWriting, isAtPlayer, isWriting } from 'scripts/writing';
import Events, { type Event } from 'utils/events';

import { getSyncPlayManager, type QueuedItem } from './links/hooks';
import { presence } from './presence';

const LOOK_EVERY = 250;
/** The others forget why somebody is missing after a while, so tell them again. */
const REPORT_EVERY = 2000;

type Manager = NonNullable<ReturnType<typeof getSyncPlayManager>>;

/**
 * The group started something while somebody here was writing. It waits until they press the button or have finished,
 * and the group goes on without them until then.
 */
class HeldStart {
    private item?: QueuedItem;
    private manager?: Manager;
    private timer?: ReturnType<typeof setInterval>;
    private reportedAt = 0;
    private readonly listeners = new Set<() => void>();

    getItem = () => this.item;

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    private setItem(item?: QueuedItem) {
        if (this.item === item) return;
        this.item = item;
        this.listeners.forEach(listener => {
            listener();
        });
    }

    /** Looks after the group from now on, also in the dashboard, where the rest of watching together takes a break. */
    start(manager: Manager) {
        if (this.manager === manager) return;
        this.manager = manager;
        manager.getQueueCore().holdBack = this.holdBack;
        Events.on(manager, 'enabled', (_e: Event, isEnabled: boolean) => {
            if (!isEnabled) this.forget();
        });
        Events.on(manager, 'queuechange', () => {
            if (this.item) this.setItem(manager.getQueueCore().getCurrentItem());
        });
    }

    /** Asked before something opens. Returns whether the page has to stay as it is. */
    private readonly holdBack = () => {
        if (isAtPlayer() || !isWriting()) {
            this.drop();
            return false;
        }
        if (this.item) return true;
        const item = this.manager?.getQueueCore().getCurrentItem();
        if (!item) return false;
        this.setItem(item);
        this.setIsWaitedFor(false);
        this.reportedAt = 0;
        clearInterval(this.timer);
        this.timer = setInterval(() => this.look(), LOOK_EVERY);
        this.look();
        return true;
    };

    private look() {
        const { manager } = this;
        const queue = manager?.getQueueCore();
        const command = manager?.getLastPlaybackCommand();
        const isOver = command?.Command === 'Stop' && command.EmittedAt.getTime() > queue!.getLastUpdateTime();
        if (!manager?.isSyncPlayEnabled() || queue!.isPlaylistEmpty() || isOver) {
            this.drop();
        } else if (isWriting()) {
            if (Date.now() - this.reportedAt < REPORT_EVERY) return;
            this.reportedAt = Date.now();
            presence.reportWriting(queue!.getGroupMillis(), manager.isPlaying());
        } else {
            this.open();
        }
    }

    /** Somebody pressed the button. */
    openNow = () => {
        finishWriting();
        this.open();
    };

    private open() {
        if (!this.item || !this.manager) return;
        this.drop();
        this.manager.getQueueCore().startPlayback(this.manager.getApiClient());
    }

    /** Nothing waits any more. The group counts on this device again. */
    drop() {
        if (!this.item) return;
        this.forget();
        this.setIsWaitedFor(true);
    }

    private forget() {
        clearInterval(this.timer);
        this.setItem();
    }

    private setIsWaitedFor(isWaitedFor: boolean) {
        const { manager } = this;
        if (!manager?.isSyncPlayEnabled()) return;
        Promise.resolve(manager.getApiClient()!.requestSyncPlaySetIgnoreWait({ IgnoreWait: !isWaitedFor })).catch((err: unknown) => {
            console.debug('[HeldStart] could not tell the group', err);
        });
    }
}

export const heldStart = new HeldStart();

/** What the group started while somebody here was writing. */
export const useHeldStart = () => useSyncExternalStore(heldStart.subscribe, heldStart.getItem);
