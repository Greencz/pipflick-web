import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('components/toast/toast', () => ({ default: vi.fn() }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('./timeSync/TimeSyncCore', () => ({ default: class {} }));
vi.mock('./PlaybackCore', () => ({ default: class {} }));
vi.mock('./QueueCore', () => ({ default: class {} }));
vi.mock('./Controller', () => ({ default: class {} }));

import Manager from './Manager';

const FILM_CHOSEN = Date.UTC(2026, 11, 28, 19, 0, 10);

const command = (name: string, emittedAt: number) => ({
    Command: name,
    When: new Date(emittedAt),
    EmittedAt: new Date(emittedAt),
    PlaylistItemId: 'film',
    PositionTicks: 0
});

describe('processCommand', () => {
    const applyCommand = vi.fn();
    let manager: InstanceType<typeof Manager>;

    beforeEach(() => {
        applyCommand.mockClear();
        manager = new Manager({});
        Object.assign(manager, {
            syncPlayEnabledAt: new Date(FILM_CHOSEN - 5000),
            syncPlayReady: true,
            playerWrapper: { isPlaybackActive: () => true },
            playbackCore: { applyCommand },
            queueCore: { getLastUpdateTime: () => FILM_CHOSEN, getCurrentPlaylistItemId: () => 'film' }
        });
    });

    it('does not end a film with a stop from before it was chosen', () => {
        manager.processCommand(command('Stop', FILM_CHOSEN - 1000));
        expect(applyCommand).not.toHaveBeenCalled();
    });

    it('stops when somebody stops the film', () => {
        manager.processCommand(command('Stop', FILM_CHOSEN + 1000));
        expect(applyCommand).toHaveBeenCalledOnce();
    });

    it('still plays with a command from before a change of the queue', () => {
        manager.processCommand(command('Unpause', FILM_CHOSEN - 1000));
        expect(applyCommand).toHaveBeenCalledOnce();
    });
});
