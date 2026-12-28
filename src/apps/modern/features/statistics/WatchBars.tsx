import Tooltip from '@mui/material/Tooltip';
import React, { type FC } from 'react';

import { useLocale } from 'hooks/useLocale';

import type { WatchedTime } from './types';
import { formatMinutes, formatTime, hasLabel } from './utils';

import './statistics.scss';

interface WatchBarsProps {
    times: WatchedTime[]
    isByMonth: boolean
    label: string
}

/** One bar for each day or month. Every bar says what it stands for when it is pointed at or read aloud. */
const WatchBars: FC<WatchBarsProps> = ({ times, isByMonth, label }) => {
    const { dateTimeLocale } = useLocale();
    const most = Math.max(1, ...times.map(i => i.Minutes));

    return (
        <div>
            <ul className='watchBars' aria-label={label}>
                {times.map(({ Date: date, Minutes: minutes }) => {
                    const text = `${formatTime(date, isByMonth, dateTimeLocale, true)}: ${formatMinutes(minutes)}`;
                    return (
                        <Tooltip key={date} title={text} placement='top' arrow enterTouchDelay={0}>
                            <li aria-label={text}>
                                {minutes > 0 && <span className='watchBars-bar' style={{ height: `${Math.max(2, 100 * minutes / most)}%` }} />}
                            </li>
                        </Tooltip>
                    );
                })}
            </ul>
            <div className='watchLabels' aria-hidden>
                {times.map(({ Date: date }, i) => <span key={date}>{hasLabel(i, times.length) && formatTime(date, isByMonth, dateTimeLocale)}</span>)}
            </div>
        </div>
    );
};

export default WatchBars;
