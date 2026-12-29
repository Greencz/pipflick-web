import { afterEach, describe, expect, it, vi } from 'vitest';

import { askPhone, isInApp, listenToWindow } from './phone';

interface FakeChannel {
    postMessage: (message: string) => void
    onmessage: ((event: { data: string }) => void) | null
}

const target = window as { PipFlickPhone?: FakeChannel };

/** A phone that answers the way the app does. */
const attach = (answer: (request: Record<string, unknown>) => object | undefined) => {
    const channel: FakeChannel = {
        postMessage: message => {
            const request = JSON.parse(message) as Record<string, unknown>;
            const reply = answer(request);
            if (reply) channel.onmessage?.({ data: JSON.stringify({ id: request.id, ...reply }) });
        },
        onmessage: null
    };
    target.PipFlickPhone = channel;
};

describe('asking the phone', () => {
    afterEach(() => {
        delete target.PipFlickPhone;
        vi.useRealTimers();
    });

    it('knows whether there is one', async () => {
        expect(isInApp()).toBe(false);
        await expect(askPhone('pushState')).rejects.toThrow();
        attach(() => undefined);
        expect(isInApp()).toBe(true);
    });

    it('gives each question its own answer', async () => {
        attach(({ ask, key }) => ({ answer: ask === 'pushOn' ? { endpoint: `for ${String(key)}`, publicKey: 'p', secret: 's' } : { isAllowed: true } }));
        const [ on, allow ] = await Promise.all([ askPhone('pushOn', { key: 'abc' }), askPhone('pushAllow') ]);
        expect(on.endpoint).toBe('for abc');
        expect(allow.isAllowed).toBe(true);
    });

    it('hears about the small window in between', async () => {
        const modes: string[] = [];
        const stop = listenToWindow(mode => modes.push(mode));
        attach(() => ({ answer: null }));
        await askPhone('picture', { width: 16, height: 9, isPlaying: true });
        target.PipFlickPhone?.onmessage?.({ data: '{"window":"small"}' });
        stop();
        target.PipFlickPhone?.onmessage?.({ data: '{"window":"full"}' });
        expect(modes).toEqual([ 'small' ]);
    });

    it('fails when the phone does, and when it stays silent', async () => {
        attach(() => ({ error: 'unknown' }));
        await expect(askPhone('pushOff')).rejects.toThrow('unknown');
        vi.useFakeTimers();
        attach(() => undefined);
        const silent = expect(askPhone('pushOff')).rejects.toThrow('did not answer');
        await vi.advanceTimersByTimeAsync(60000);
        await silent;
    });
});
