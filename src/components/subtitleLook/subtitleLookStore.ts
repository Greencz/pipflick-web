import { getDisplayPreferenceApi } from '@jellyfin/sdk/lib/utils/api/display-preference-api';

import { ServerConnections } from 'lib/jellyfin-apiclient';
import appSettings from 'scripts/settings/appSettings';

import { cleanLook, fromJellyfin, isSameLook, STANDARD_LOOK, type SubtitleLook } from './subtitleLook';

/**
 * The look has a record of its own on the server. The one with all other settings is always saved as a whole, so a device
 * with an old copy of it would bring an old look back.
 */
const RECORD = { displayPreferencesId: 'subtitlelook', client: 'pipflick' };
const FIELD = 'look';

const ACCOUNT_KEY = 'pipflick-subtitlelook';
const DEVICE_KEY = 'pipflick-subtitlelook-device';
/** Says that this device follows the account, whatever Jellyfin's old settings say. */
const FOLLOWS_ACCOUNT = 'account';
/** A change that the server does not have yet. */
const UNSENT_KEY = 'pipflick-subtitlelook-unsent';
const JELLYFIN_KEY = 'localplayersubtitleappearance3';

/** Sliders change the look many times a second. */
const SAVE_DELAY = 500;

export type SaveState = 'none' | 'saving' | 'saved' | 'failed';

export interface LookState {
    look: SubtitleLook
    /** This device has a look of its own. */
    isDevice: boolean
    save: SaveState
}

const parse = (text: string | null): unknown => {
    try {
        return text ? JSON.parse(text) : undefined;
    } catch {
        return undefined;
    }
};

/**
 * The look of the subtitles of one person: that of the device if it has one, else that of the account.
 */
export class SubtitleLookStore {
    private readonly getUserId: () => string | undefined;
    /** Somebody who sets up another account does so for all of its devices. */
    readonly canHaveDevice: boolean;
    private readonly listeners = new Set<() => void>();
    private state: LookState | undefined;
    private stateUserId: string | undefined;
    private timer: ReturnType<typeof setTimeout> | undefined;
    /** Goes up with every change, so an answer that is older than the last one is known. */
    private changes = 0;

    constructor(getUserId: () => string | undefined, canHaveDevice = true) {
        this.getUserId = getUserId;
        this.canHaveDevice = canHaveDevice;
    }

    readonly subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    readonly getState = (): LookState => {
        const userId = this.getUserId();
        if (!this.state || this.stateUserId !== userId) {
            this.stateUserId = userId;
            this.state = { ...this.read(userId), save: 'none' };
        }
        return this.state;
    };

    private read(userId: string | undefined): Pick<LookState, 'look' | 'isDevice'> {
        if (!userId) return { look: STANDARD_LOOK, isDevice: false };
        const own = this.canHaveDevice ? this.readDevice(userId) : undefined;
        return {
            look: own ?? cleanLook(parse(appSettings.get(ACCOUNT_KEY, userId))),
            isDevice: !!own
        };
    }

    private readDevice(userId: string) {
        const kept = appSettings.get(DEVICE_KEY, userId);
        if (kept === FOLLOWS_ACCOUNT) return undefined;
        if (kept) return cleanLook(parse(kept));

        const old = parse(appSettings.get(JELLYFIN_KEY, userId));
        if (!old) return undefined;
        const look = fromJellyfin(old);
        // The old page also kept a look that nobody had touched
        return isSameLook(look, STANDARD_LOOK) ? undefined : look;
    }

    private set(state: Partial<LookState>) {
        this.state = { ...this.getState(), ...state };
        this.listeners.forEach(listener => {
            listener();
        });
    }

    readonly change = (change: Partial<SubtitleLook>) => {
        const userId = this.getUserId();
        if (!userId) return;
        const { look: before, isDevice } = this.getState();
        const look = cleanLook({ ...before, ...change });

        if (isDevice) {
            appSettings.set(DEVICE_KEY, JSON.stringify(look), userId);
            this.set({ look, save: 'saved' });
            return;
        }
        this.changes += 1;
        appSettings.set(ACCOUNT_KEY, JSON.stringify(look), userId);
        appSettings.set(UNSENT_KEY, 'true', userId);
        this.set({ look, save: 'saving' });
        clearTimeout(this.timer);
        this.timer = setTimeout(() => {
            void this.send(userId);
        }, SAVE_DELAY);
    };

    /** A look of its own starts as the one of the account. */
    readonly setDevice = (isDevice: boolean) => {
        const userId = this.getUserId();
        if (!userId || !this.canHaveDevice || isDevice === this.getState().isDevice) return;
        appSettings.set(DEVICE_KEY, isDevice ? JSON.stringify(this.getState().look) : FOLLOWS_ACCOUNT, userId);
        this.set({ ...this.read(userId), save: 'saved' });
    };

    private async send(userId: string) {
        const change = this.changes;
        const isCurrent = () => change === this.changes && userId === this.getUserId();
        try {
            const api = this.getApi();
            const { data: record } = await api.getDisplayPreferences({ ...RECORD, userId });
            // Read here, so the last of many changes is the one that is sent
            const look = appSettings.get(ACCOUNT_KEY, userId);
            await api.updateDisplayPreferences({
                ...RECORD,
                userId,
                displayPreferencesDto: { ...record, CustomPrefs: { ...record.CustomPrefs, [FIELD]: look } }
            });
            if (!isCurrent()) return;
            appSettings.set(UNSENT_KEY, 'false', userId);
            if (this.getState().save === 'saving') this.set({ save: 'saved' });
        } catch (err) {
            console.error('[subtitleLook] could not save the look', err);
            if (isCurrent()) this.set({ save: 'failed' });
        }
    }

    /** Asks the server for the look of the account, which may have changed on another device. */
    readonly refresh = async () => {
        const userId = this.getUserId();
        if (!userId) return;
        if (appSettings.get(UNSENT_KEY, userId) === 'true') {
            // It is on its way already, or did not get there the last time
            if (this.getState().save !== 'saving') await this.send(userId);
            return;
        }

        const change = this.changes;
        try {
            const { data: record } = await this.getApi().getDisplayPreferences({ ...RECORD, userId });
            if (change !== this.changes || userId !== this.getUserId()) return;
            appSettings.set(ACCOUNT_KEY, JSON.stringify(cleanLook(parse(record.CustomPrefs?.[FIELD] ?? null))), userId);
            const { look, isDevice } = this.read(userId);
            const now = this.getState();
            if (isDevice !== now.isDevice || !isSameLook(look, now.look)) this.set({ look, isDevice });
        } catch (err) {
            // The last one that is known does until then
            console.warn('[subtitleLook] could not ask for the look', err);
        }
    };

    private getApi() {
        const api = ServerConnections.getApi();
        if (!api) throw new Error('No server');
        return getDisplayPreferenceApi(api);
    }
}

/** The look for whoever is signed in. */
export const subtitleLookStore = new SubtitleLookStore(() => ServerConnections.currentApiClient()?.getCurrentUserId() || undefined);
