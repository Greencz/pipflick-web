import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useLayoutEffect, useRef, useState } from 'react';

import globalize from 'lib/globalize';

interface OverviewProps {
    text?: string | null
    isLoading: boolean
    isError: boolean
    /** How many lines there are room for before the rest is folded away. */
    lines: number
}

/** What it is about. A long text ends with a whole line, and a press shows the rest. */
const Overview: FC<OverviewProps> = ({ text, isLoading, isError, lines }) => {
    const [ isOpen, setIsOpen ] = useState(false);
    const [ isCut, setIsCut ] = useState(false);
    const words = useRef<HTMLParagraphElement>(null);
    const onToggle = useCallback(() => setIsOpen(was => !was), []);

    useLayoutEffect(() => {
        const element = words.current;
        if (!element || isOpen) return;
        const look = () => setIsCut(element.scrollHeight > element.clientHeight + 1);
        look();
        // Turning a phone makes room for more
        window.addEventListener('resize', look);
        return () => window.removeEventListener('resize', look);
    }, [ text, isLoading, isOpen, lines ]);

    if (isLoading) return <Skeleton variant='rounded' height={120} sx={{ flexGrow: 1 }} aria-label={globalize.translate('RequestOverviewLoading')} />;
    return (
        <div style={{ minWidth: 0 }}>
            <Typography ref={words} sx={isOpen ? undefined : { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden' }}>
                {text || globalize.translate(isError ? 'RequestOverviewFailed' : 'RequestNoOverview')}
            </Typography>
            {isCut && <Button variant='text' onClick={onToggle} aria-expanded={isOpen} sx={{ minHeight: 44, ml: -1 }}>{globalize.translate(isOpen ? 'ShowLess' : 'ShowMore')}</Button>}
        </div>
    );
};

export default Overview;
