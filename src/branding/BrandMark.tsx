import React, { type FC } from 'react';

import alone from './images/icon-transparent.png';
import together from './images/icon-together.png';
import { useIsTogether } from './together';

interface BrandMarkProps {
    /** Width and height, in pixels or any CSS length. */
    size: number | string
    /**
     * Leave this out for the logo of the app, which follows what this device is doing.
     * Use `together` for everything about other people: groups, invitations, friends and what is shared with them.
     */
    kind?: 'alone' | 'together'
}

/** The robin of the app, or two of them. Decoration only, so say in words what it stands for. */
const BrandMark: FC<BrandMarkProps> = ({ size, kind }) => {
    const isTogether = useIsTogether();
    const isPair = kind ? kind === 'together' : isTogether;

    return (
        <img
            src={isPair ? together : alone}
            alt=''
            aria-hidden
            data-brand-mark={isPair ? 'together' : 'alone'}
            style={{ width: size, height: size, flexShrink: 0, display: 'block' }}
        />
    );
};

export default BrandMark;
