import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, type PropsWithChildren, useCallback, useEffect } from 'react';

import { checkConnection, onConnectionBack } from 'apps/modern/features/connection/connection';
import { mayReload } from 'apps/modern/features/connection/pageLoad';
import loading from 'components/loading/loading';
import globalize from 'lib/globalize';

/** In place of a page that could not be loaded. It comes by itself as soon as that is possible. */
const PageNotLoaded: FC<PropsWithChildren> = ({ children }) => {
    const onAgain = useCallback(() => window.location.reload(), []);

    useEffect(() => {
        let isHere = true;
        loading.hide();
        const forget = onConnectionBack(onAgain);
        // With a connection it is an update of PipFlick: this page still asks for the old files
        void checkConnection().then(isThere => {
            if (isHere && isThere && mayReload()) onAgain();
        });
        return () => {
            isHere = false;
            forget();
        };
    }, [ onAgain ]);

    return (
        <Stack role='alert' spacing={2} sx={{ alignItems: 'center', textAlign: 'center', maxWidth: 420, mx: 'auto', mt: '18vh', px: 2 }}>
            <Typography variant='h2' component='h1'>{globalize.translate('PageNotLoaded')}</Typography>
            <Typography color='text.secondary'>{globalize.translate('PageNotLoadedHelp')}</Typography>
            <Button variant='contained' onClick={onAgain} sx={{ minHeight: 48, px: 4 }}>{globalize.translate('PageNotLoadedAgain')}</Button>
            {children}
        </Stack>
    );
};

export default PageNotLoaded;
