import Typography from '@mui/material/Typography';
import React, { type FC, useEffect, useRef } from 'react';

/** The heading of a screen. It takes the focus, so that a screen reader and the keyboard begin at the top of the new screen. */
const StepTitle: FC<{ title: string, text?: string }> = ({ title, text }) => {
    const ref = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        ref.current?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
    }, []);
    return (
        <div>
            <Typography ref={ref} tabIndex={-1} variant='h1' sx={{ m: 0, mb: 1, fontSize: '1.6rem', fontWeight: 700, outline: 'none' }}>{title}</Typography>
            {text && <Typography sx={{ color: 'text.secondary' }}>{text}</Typography>}
        </div>
    );
};

export default StepTitle;
