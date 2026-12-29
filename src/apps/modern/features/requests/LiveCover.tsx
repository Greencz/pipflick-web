import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import type { FoundMedia } from './types';
import { getShortText, isLive } from './utils';

import './requests.scss';

/** Whether there is something to say on the poster. What is not out yet only has a date. */
export const hasCover = ({ Request, Progress, IsComing }: FoundMedia) => (
    Request ? isLive(Request) && Request.Step !== 'NotOutYet' : IsComing && typeof Progress === 'number'
);

/** How far something is, on its poster. */
const LiveCover: FC<{ media: FoundMedia }> = ({ media }) => {
    const { Request: request } = media;
    const progress = request ? request.Progress : media.Progress;
    const isTroubled = !!request && request.Problem !== 'None';
    return (
        <span className='liveCover'>
            {typeof progress === 'number' && <span className='liveCover-percent'>{globalize.translate('RequestPercent', progress)}</span>}
            <span className={isTroubled ? 'liveCover-text isTroubled' : 'liveCover-text'}>{request ? getShortText(request) : globalize.translate('RequestDownloadingStart')}</span>
            {typeof progress === 'number' && (
                <span aria-hidden style={{ display: 'block', height: 6, borderRadius: 9, background: 'rgba(255, 255, 255, .22)', overflow: 'hidden' }}>
                    <span style={{ display: 'block', width: `${progress}%`, height: '100%', background: 'var(--jf-palette-primary-main)', transition: 'width 800ms' }} />
                </span>
            )}
        </span>
    );
};

export default LiveCover;
