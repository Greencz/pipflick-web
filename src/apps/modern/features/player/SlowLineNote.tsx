import React, { type FC, useEffect, useState } from 'react';

import { useGroupPeople } from 'apps/modern/features/watchTogether/PresenceBar';
import { playbackManager } from 'components/playback/playbackmanager';
import globalize from 'lib/globalize';

import PlayerNote from './PlayerNote';
import { type FilmLook, SlowLine } from './slowLine';

const LOOK_EVERY = 1000;
const SAY_FOR = 8000;

const getAhead = ({ buffered, currentTime }: HTMLVideoElement) => {
    for (let i = 0; i < buffered.length; i++) {
        if (buffered.start(i) <= currentTime + 0.1 && buffered.end(i) >= currentTime) return buffered.end(i) - currentTime;
    }
    return 0;
};

const lookAtFilm = (): FilmLook | undefined => {
    const video = document.querySelector<HTMLVideoElement>('.htmlvideoplayer');
    const player = playbackManager.getCurrentPlayer() as { isPausedByPerson?: boolean } | null;
    // Only what already ran can come in too slowly
    if (!video || !player || !video.currentTime) return;
    const length = (playbackManager.duration(player) ?? 0) / 1e7;
    return {
        time: video.currentTime,
        ahead: getAhead(video),
        left: length ? length - (playbackManager.currentTime(player) ?? 0) / 1000 : Infinity,
        isOn: !player.isPausedByPerson && !video.paused && !video.ended && !video.error
    };
};

/** Makes the picture smaller when the connection gets too slow for it, and says so. Later it gets sharper again. */
const SlowLineNote: FC = () => {
    const { people } = useGroupPeople();
    const [ smallerAt, setSmallerAt ] = useState<number>();

    useEffect(() => {
        const line = new SlowLine();
        const timer = setInterval(() => {
            const wish = line.look(lookAtFilm(), Date.now());
            if (!wish) return;
            playbackManager.adaptToConnection(wish).then((hasChanged: boolean) => {
                if (!hasChanged || wish !== 'smaller') return;
                line.noteSmaller(Date.now());
                setSmallerAt(Date.now());
            }).catch((err: unknown) => {
                console.warn('[SlowLineNote] could not adapt to the connection', err);
            });
        }, LOOK_EVERY);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (!smallerAt) return;
        const timer = setTimeout(() => setSmallerAt(undefined), SAY_FOR);
        return () => clearTimeout(timer);
    }, [ smallerAt ]);

    // With others, the line about who waits for whom is there
    if (!smallerAt || people.length > 1) return null;
    return <PlayerNote><span>{globalize.translate('PlayerSmaller')}</span></PlayerNote>;
};

export default SlowLineNote;
