import React, { type CSSProperties, type FC, useSyncExternalStore } from 'react';

import type { SubtitleKind } from 'components/subtitleLook/LookEditor';
import { getTextStyle } from 'components/subtitleLook/subtitleLook';
import { subtitleLookStore } from 'components/subtitleLook/subtitleLookStore';
import globalize from 'lib/globalize';

/** Where the film shows subtitles by itself, a sample stands in the middle and does not cover them. */
const MIDDLE = 50;

/** A line to judge the look by, for as long as nobody in the film says anything. */
const LookSample: FC<{ kind?: SubtitleKind }> = ({ kind }) => {
    const { look } = useSyncExternalStore(subtitleLookStore.subscribe, subtitleLookStore.getState);
    const isApart = kind === 'picture' || (kind === 'styled' && !look.isForStyled);
    return (
        <div className='subtitlesSample' aria-hidden style={{ '--subtitles-height': isApart ? MIDDLE : look.height } as CSSProperties}>
            <div className='videoSubtitlesInner' style={getTextStyle(look)}>{globalize.translate('SubtitleLookSample')}</div>
        </div>
    );
};

export default LookSample;
