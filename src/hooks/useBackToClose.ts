import { useEffect, useRef } from 'react';

import type { RouterHistory } from 'components/router/routerHistory';
import { history } from 'RootAppRouter';
import { BackStack } from 'utils/backStack';

let backStack: BackStack | undefined;

/** The router is not there yet while the files load. */
const getBackStack = () => {
    backStack ??= new BackStack(history as RouterHistory);
    return backStack;
};

/** The same for what is not a component. Returns what to call when it closes, for whatever reason. */
export const addBackStep = (onClose: () => void) => getBackStack().add(onClose);

/**
 * Back closes the panel instead of leaving the page behind it. For everything that lies over a page,
 * and for a step inside of it that has its own way back.
 */
export const useBackToClose = (isOpen: boolean, onClose: () => void) => {
    const close = useRef(onClose);
    useEffect(() => {
        close.current = onClose;
    }, [ onClose ]);

    useEffect(() => {
        const stack = getBackStack();
        if (isOpen) return stack.add(() => close.current());
    }, [ isOpen ]);
};
