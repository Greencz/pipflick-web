import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import React, { type FC, useCallback, useState } from 'react';

import { appHost } from 'components/apphost';
import EmptyState from 'components/EmptyState';
import Page from 'components/Page';
import PageNotLoaded from 'components/router/PageNotLoaded';
import toast from 'components/toast/toast';
import { AppFeature } from 'constants/appFeature';
import globalize from 'lib/globalize';
import { ConnectionState, ServerConnections } from 'lib/jellyfin-apiclient';

interface ConnectionErrorPageProps {
    state: ConnectionState
}

/** Instead of the page somebody wanted, when the PipFlick at this address cannot be used as it is. */
const ConnectionErrorPage: FC<ConnectionErrorPageProps> = ({ state }) => {
    const [ isConnecting, setIsConnecting ] = useState(false);

    const onSignIn = useCallback(async () => {
        setIsConnecting(true);

        try {
            await ServerConnections.updateSavedServerId(ServerConnections.getLastUsedServer());
            window.location.reload();
        } catch (err) {
            console.error('[ConnectionErrorPage] Failed to force connect to server', err);
            toast(globalize.translate('HeaderConnectionFailure'));
            setIsConnecting(false);
        }
    }, []);

    const otherServer = appHost.supports(AppFeature.MultiServer) && (
        <Button variant='text' href='#/selectserver' sx={{ minHeight: 48 }}>{globalize.translate('ButtonChangeServer')}</Button>
    );
    const isNew = state === ConnectionState.ServerMismatch;

    return (
        <Page
            id='connectionErrorPage'
            className='mainAnimatedPage standalonePage'
            isBackButtonEnabled={false}
            shouldAutoFocus={isNew}
        >
            {/* It may only be starting, so nobody has to do anything about it */}
            {state === ConnectionState.Unavailable ? <PageNotLoaded>{otherServer}</PageNotLoaded> : (
                <EmptyState title={globalize.translate(isNew ? 'HeaderServerMismatch' : 'HeaderUpdateRequired')}>
                    <p>{globalize.translate(isNew ? 'MessageServerMismatch' : 'PipFlickTooOld')}</p>
                    <Stack spacing={1} sx={{ alignItems: 'center', mt: 2 }}>
                        {isNew && (
                            <Button variant='contained' onClick={onSignIn} disabled={isConnecting} sx={{ minHeight: 48, px: 4 }}>{globalize.translate('ConnectAnyway')}</Button>
                        )}
                        {otherServer}
                    </Stack>
                </EmptyState>
            )}
        </Page>
    );
};

export default ConnectionErrorPage;
