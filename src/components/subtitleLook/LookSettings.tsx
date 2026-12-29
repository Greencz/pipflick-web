import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import React, { type FC, useEffect, useSyncExternalStore } from 'react';

import globalize from 'lib/globalize';

import LookEditor from './LookEditor';
import { getTextStyle } from './subtitleLook';
import type { SubtitleLookStore } from './subtitleLookStore';

import './lookSettings.scss';

/** The look on the page with the settings, with a picture instead of a film. */
const LookSettings: FC<{ store: SubtitleLookStore }> = ({ store }) => {
    const { look } = useSyncExternalStore(store.subscribe, store.getState);

    useEffect(() => {
        void store.refresh();
    }, [ store ]);

    return (
        <Paper elevation={0} className='lookSettings'>
            <Box className='lookSettings-picture'>
                <span style={getTextStyle(look)}>{globalize.translate('SubtitleLookSample')}</span>
            </Box>
            <LookEditor store={store} />
        </Paper>
    );
};

export default LookSettings;
