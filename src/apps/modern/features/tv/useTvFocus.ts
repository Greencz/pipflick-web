import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

import { tvFocus } from './tvFocus';

/** Keeps something chosen while the TV layout is shown. */
export const useTvFocus = (isTv: boolean) => {
    const { pathname, search, key } = useLocation();
    const isBack = useNavigationType() === 'POP';

    useEffect(() => {
        if (!isTv) return;
        tvFocus.start();
        return () => tvFocus.stop();
    }, [ isTv ]);

    const path = `${pathname}${search}`;
    useEffect(() => {
        if (isTv) tvFocus.onPage(path, key, isBack);
        // Windows over the page have steps of their own in the history, with the same address
    }, [ isTv, path ]);
};
