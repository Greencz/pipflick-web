import { Action } from 'history';
import React, { FunctionComponent, useEffect, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

import { isLoadError } from 'apps/modern/features/connection/pageLoad';
import Page from 'components/Page';
import PageNotLoaded from 'components/router/PageNotLoaded';
import globalize from 'lib/globalize';
import type { RestoreViewFailResponse } from 'types/viewManager';

import viewManager from './viewManager';
import { AppType } from 'constants/appType';

export interface ViewManagerPageProps {
    appType?: AppType
    controller: string
    view: string
    type?: string
    isFullscreen?: boolean
    isNowPlayingBarEnabled?: boolean
    isThemeMediaSupported?: boolean
    transition?: string
}

interface ViewOptions {
    url: string
    type?: string
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    state: any
    autoFocus: boolean
    fullscreen?: boolean
    transition?: string
    options: {
        supportsThemeMedia?: boolean
        enableMediaControl?: boolean
    }
}

const importController = (
    appType: AppType,
    controller: string,
    view: string
) => {
    switch (appType) {
        case AppType.Dashboard:
            return Promise.all([
                import(/* webpackChunkName: "[request]" */ `../../apps/dashboard/controllers/${controller}`),
                import(/* webpackChunkName: "[request]" */ `../../apps/dashboard/controllers/${view}`)
                    .then(html => globalize.translateHtml(html))
            ]);
        case AppType.Wizard:
            return Promise.all([
                import(/* webpackChunkName: "[request]" */ `../../apps/wizard/controllers/${controller}`),
                import(/* webpackChunkName: "[request]" */ `../../apps/wizard/controllers/${view}`)
                    .then(html => globalize.translateHtml(html))
            ]);
        default:
            return Promise.all([
                import(/* webpackChunkName: "[request]" */ `../../apps/legacy/controllers/${controller}`),
                import(/* webpackChunkName: "[request]" */ `../../apps/legacy/controllers/${view}`)
                    .then(html => globalize.translateHtml(html))
            ]);
    }
};

const loadView = async (
    appType: AppType,
    controller: string,
    view: string,
    viewOptions: ViewOptions
) => {
    const [ controllerFactory, viewHtml ] = await importController(appType, controller, view);

    viewManager.loadView({
        ...viewOptions,
        controllerFactory,
        view: viewHtml
    });
};

/**
 * Page component that renders legacy views via the ViewManager.
 * NOTE: Any new pages should use the generic Page component instead.
 */
const ViewManagerPage: FunctionComponent<ViewManagerPageProps> = ({
    appType = AppType.Legacy,
    controller,
    view,
    type,
    isFullscreen = false,
    isNowPlayingBarEnabled = true,
    isThemeMediaSupported = false,
    transition
}) => {
    const location = useLocation();
    const navigationType = useNavigationType();
    const [ isMissing, setIsMissing ] = useState(false);

    useEffect(() => {
        const loadPage = () => {
            const viewOptions = {
                url: location.pathname + location.search,
                type,
                state: location.state,
                autoFocus: false,
                fullscreen: isFullscreen,
                transition,
                options: {
                    supportsThemeMedia: isThemeMediaSupported,
                    enableMediaControl: isNowPlayingBarEnabled
                }
            };

            if (navigationType !== Action.Pop) {
                console.debug('[ViewManagerPage] loading view [%s]', view);
                return loadView(appType, controller, view, viewOptions);
            }

            console.debug('[ViewManagerPage] restoring view [%s]', view);
            return viewManager.tryRestoreView(viewOptions)
                .catch(async (result?: RestoreViewFailResponse) => {
                    if (!result?.cancelled) {
                        console.debug('[ViewManagerPage] restore failed; loading view [%s]', view);
                        return loadView(appType, controller, view, viewOptions);
                    }
                });
        };

        let isHere = true;
        setIsMissing(false);
        loadPage().catch((err: unknown) => {
            console.error('[ViewManagerPage] failed to load view [%s]', view, err);
            if (isHere && isLoadError(err)) setIsMissing(true);
        });
        return () => {
            isHere = false;
        };
    },
    // location.state and navigationType are NOT included as dependencies here since dialogs will update state while the current view stays the same
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
        controller,
        view,
        type,
        isFullscreen,
        isNowPlayingBarEnabled,
        isThemeMediaSupported,
        transition,
        location.pathname,
        location.search
    ]);

    if (isMissing) {
        return (
            <Page id='pageNotLoaded' className='mainAnimatedPage libraryPage'>
                <PageNotLoaded />
            </Page>
        );
    }

    return null;
};

export default ViewManagerPage;
