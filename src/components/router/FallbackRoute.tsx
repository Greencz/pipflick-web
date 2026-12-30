import React, { useMemo } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import Page from 'components/Page';
import EmptyState from 'components/EmptyState';
import LinkButton from 'elements/emby-button/LinkButton';
import globalize from 'lib/globalize';

const FallbackRoute = () => {
    const location = useLocation();

    // Check if the requested path should be redirected
    const to = useMemo(() => {
        const _to = {
            search: location.search,
            hash: location.hash
        };

        // Redirect old wizard paths
        if (RegExp(/^\/wizard[a-z]+\.html/i).test(location.pathname)) {
            return { ..._to, pathname: `/wizard/${location.pathname.slice(7, -5)}` };
        }

        // If a path ends in ".html", redirect to the path with it removed
        if (location.pathname.endsWith('.html')) {
            return { ..._to, pathname: location.pathname.slice(0, -5) };
        }
    }, [ location ]);

    if (to) {
        console.warn('[FallbackRoute] You are using a deprecated URL format. This will stop working in a future Jellyfin update.');

        return (
            <Navigate
                replace
                to={to}
            />
        );
    }

    return (
        <Page
            id='fallbackPage'
            title={globalize.translate('HeaderPageNotFound')}
            className='mainAnimatedPage libraryPage'
            shouldAutoFocus
        >
            <EmptyState title={globalize.translate('HeaderPageNotFound')}>
                <p>{globalize.translate('PageNotFound')}</p>
                <LinkButton
                    className='raised button-submit'
                    href='#/home'
                >
                    {globalize.translate('GoHome')}
                </LinkButton>
            </EmptyState>
        </Page>
    );
};

export default FallbackRoute;
