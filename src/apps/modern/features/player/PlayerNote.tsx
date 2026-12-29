import Box from '@mui/material/Box';
import React, { type FC, type PropsWithChildren, useEffect } from 'react';

/** A line over the picture, also while the buttons are hidden. */
const PlayerNote: FC<PropsWithChildren> = ({ children }) => {
    // An invitation goes below what is said about the film
    useEffect(() => {
        const { style } = document.documentElement;
        style.setProperty('--pf-waiting', '52px');
        return () => {
            style.removeProperty('--pf-waiting');
        };
    }, []);

    return (
        <Box
            role='status'
            sx={{
                position: 'fixed',
                top: 'calc(64px + env(safe-area-inset-top))',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 1100,
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                boxSizing: 'border-box',
                width: 'max-content',
                maxWidth: 'calc(100vw - 24px)',
                px: 2,
                py: 1,
                borderRadius: 6,
                bgcolor: 'rgba(20, 22, 28, 0.9)',
                color: '#fff'
            }}
        >
            {children}
        </Box>
    );
};

export default PlayerNote;
