import { beforeEach, describe, expect, it, vi } from 'vitest';

const getCurrentUser = vi.fn();
const client = { serverId: () => 's', accessToken: vi.fn<() => string | null>() };
vi.mock('@jellyfin/sdk/lib/utils/api/user-api', () => ({ getUserApi: () => ({ getCurrentUser }) }));
vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: { currentApiClient: () => client, getApi: () => ({}) } }));

import events from 'utils/events';
import { queryClient } from 'utils/query/queryClient';

import { getStatus, watchSignIn } from './signedOut';

const settle = () => new Promise(resolve => {
    setTimeout(resolve, 0);
});

describe('getStatus', () => {
    it('reads both kinds of errors', () => {
        expect(getStatus({ response: { status: 401 } })).toBe(401);
        expect(getStatus({ status: 404 })).toBe(404);
        expect(getStatus(new Error('no network'))).toBeUndefined();
        expect(getStatus(null)).toBeUndefined();
    });
});

describe('watchSignIn', () => {
    const onSignedOut = vi.fn();

    beforeEach(() => {
        vi.resetAllMocks();
        client.accessToken.mockReturnValue('t');
        getCurrentUser.mockRejectedValue({ response: { status: 401 } });
    });

    it('tells it once, however many requests are refused', async () => {
        const stop = watchSignIn(onSignedOut);
        events.trigger(client, 'requestfail', [ { status: 401 } ]);
        events.trigger(client, 'requestfail', [ { status: 401 } ]);
        await settle();
        stop();
        expect(onSignedOut).toHaveBeenCalledOnce();
    });

    it('also hears of refused queries', async () => {
        const stop = watchSignIn(onSignedOut);
        await queryClient.fetchQuery({ queryKey: [ 'refused' ], queryFn: () => Promise.reject({ response: { status: 401 } }) }).catch(() => undefined);
        await settle();
        stop();
        expect(onSignedOut).toHaveBeenCalledOnce();
    });

    it('stays when the server still knows the sign-in, or does not answer', async () => {
        const stop = watchSignIn(onSignedOut);
        getCurrentUser.mockResolvedValueOnce({ data: {} });
        events.trigger(client, 'requestfail', [ { status: 401 } ]);
        await settle();
        getCurrentUser.mockRejectedValueOnce(new Error('no network'));
        events.trigger(client, 'requestfail', [ { status: 401 } ]);
        await settle();
        stop();
        expect(getCurrentUser).toHaveBeenCalledTimes(2);
        expect(onSignedOut).not.toHaveBeenCalled();
    });

    it('stays when somebody signed in again meanwhile', async () => {
        const stop = watchSignIn(onSignedOut);
        client.accessToken.mockReturnValueOnce('old').mockReturnValue('new');
        events.trigger(client, 'requestfail', [ { status: 401 } ]);
        await settle();
        stop();
        expect(onSignedOut).not.toHaveBeenCalled();
    });

    it('does not ask for other refusals, or without a sign-in', async () => {
        const stop = watchSignIn(onSignedOut);
        events.trigger(client, 'requestfail', [ { status: 403 } ]);
        client.accessToken.mockReturnValue(null);
        events.trigger(client, 'requestfail', [ { status: 401 } ]);
        await settle();
        stop();
        expect(getCurrentUser).not.toHaveBeenCalled();
    });
});
