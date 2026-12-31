import type { FC } from 'react';

import { renderComponent } from 'utils/reactUtils';

import TvServers, { type TvServersProps } from './TvServers';
import TvSignIn, { type TvSignInProps } from './TvSignIn';

import './tvSignIn.scss';

/** Puts one of them over a page of the older kind. What it gives back takes it away again. */
const show = <P extends object>(component: FC<P>, props: P, page: HTMLElement) => {
    const element = document.createElement('div');
    page.appendChild(element);
    const remove = renderComponent(component, props, element);
    return () => {
        element.remove();
        remove();
    };
};

export const showTvSignIn = (page: HTMLElement, props: TvSignInProps) => show(TvSignIn, props, page);
export const showTvServers = (page: HTMLElement, props: TvServersProps) => show(TvServers, props, page);
