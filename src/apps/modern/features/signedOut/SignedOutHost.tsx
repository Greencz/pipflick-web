import { type FC, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import toast from 'components/toast/toast';
import viewContainer from 'components/viewContainer';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { queryClient } from 'utils/query/queryClient';

import { watchSignIn } from './signedOut';

/** Whoever was signed out from elsewhere gets the page to sign in, and comes back to where they were. */
const SignedOutHost: FC = () => {
    const { user } = useApi();
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    const place = useRef('');
    place.current = pathname + search;

    const userId = user?.Id;
    useEffect(() => {
        if (!userId) return;
        return watchSignIn(() => {
            const back = encodeURIComponent(place.current);
            const serverId = ServerConnections.currentApiClient()?.serverId() ?? '';
            ServerConnections.logout().then(() => {
                queryClient.clear();
                viewContainer.reset();
                navigate(`/login?serverid=${serverId}&url=${back}`, { replace: true });
                toast(globalize.translate('SignedOutElsewhere'));
            }).catch((err: unknown) => console.warn('[SignedOut] could not go to the sign-in page', err));
        });
    }, [ navigate, userId ]);

    return null;
};

export default SignedOutHost;
