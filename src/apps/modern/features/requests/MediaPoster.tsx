import React, { type FC, useCallback, useState } from 'react';

import '../social/social.scss';

interface MediaPosterProps {
    title: string
    url?: string | null
}

/** The poster of something that is not in the library, or its title when there is none. */
const MediaPoster: FC<MediaPosterProps> = ({ title, url }) => {
    const [ hasFailed, setHasFailed ] = useState(false);
    const onError = useCallback(() => setHasFailed(true), []);

    return (
        <span className='poster-image'>
            {url && !hasFailed ? <img src={url} alt='' loading='lazy' onError={onError} /> : <span className='poster-name' aria-hidden>{title}</span>}
        </span>
    );
};

export default MediaPoster;
