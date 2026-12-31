import { dehydrate, QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { withoutErrors } from './queryClient';

describe('withoutErrors', () => {
    it('keeps what was loaded, but not why it failed before', async () => {
        const client = new QueryClient();
        let count = 0;
        await client.fetchQuery({
            queryKey: [ 'films' ],
            queryFn: () => {
                if (!count++) throw new Error('not yet');
                return 'Charade';
            },
            retry: 1,
            retryDelay: 0
        });
        client.getQueryCache().find({ queryKey: [ 'films' ] })!.state.fetchFailureReason = new Error('not yet');
        const { clientState } = withoutErrors({ timestamp: 1, buster: '', clientState: dehydrate(client) });
        expect(clientState.queries[0].state).toMatchObject({ data: 'Charade', error: null, fetchFailureReason: null });
    });
});
