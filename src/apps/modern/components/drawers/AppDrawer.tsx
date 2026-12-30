import React, { FC } from 'react';

import ResponsiveDrawer, { ResponsiveDrawerProps } from 'components/ResponsiveDrawer';

import { ASYNC_PUBLIC_ROUTES, ASYNC_USER_ROUTES } from '../../routes/asyncRoutes';
import { LEGACY_PUBLIC_ROUTES, LEGACY_USER_ROUTES } from '../../routes/legacyRoutes';

import MainDrawerContent from './MainDrawerContent';

const DRAWERLESS_ROUTES = [
    'video' // video player
];

/** Before somebody signed in there is nowhere else to go. */
const PUBLIC_ROUTES = [
    ...ASYNC_PUBLIC_ROUTES,
    ...LEGACY_PUBLIC_ROUTES
];

const MAIN_DRAWER_ROUTES = [
    ...ASYNC_USER_ROUTES,
    ...LEGACY_USER_ROUTES
].filter(route => !DRAWERLESS_ROUTES.includes(route.path));

const isOneOf = (routes: { path: string }[], path: string) => routes.some(route => route.path === path || `/${route.path}` === path);

/** Also there before anybody signed in, but a page like the others afterwards. */
const PHONE_PATH = '/phone';

/** Utility function to check if a path has a drawer. */
export const isDrawerPath = (path: string) => (
    path === PHONE_PATH || isOneOf(MAIN_DRAWER_ROUTES, path)
    // An address that does not exist: the way on is in the bar
    || !(isOneOf(PUBLIC_ROUTES, path) || DRAWERLESS_ROUTES.includes(path.replace(/^\//, '')))
);

const AppDrawer: FC<ResponsiveDrawerProps> = ({
    open = false,
    onClose,
    onOpen
}) => (
    <ResponsiveDrawer
        open={open}
        onClose={onClose}
        onOpen={onOpen}
        mobileAnchor='bottom'
    >
        <MainDrawerContent />
    </ResponsiveDrawer>
);

export default AppDrawer;
