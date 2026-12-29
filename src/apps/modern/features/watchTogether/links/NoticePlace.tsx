import React, { type FC, useLayoutEffect, useRef } from 'react';

import { getSlots, setSlots } from './slots';

/** Here an invitation takes its own room instead of covering something. */
const NoticePlace: FC = () => {
    const place = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const element = place.current!;
        setSlots({ notices: element });
        return () => {
            // The next place can be there before this one is gone
            if (getSlots().notices === element) setSlots({ notices: undefined });
        };
    }, []);
    return <div ref={place} className='noticePlace' />;
};

export default NoticePlace;
