import React, { type FC, useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

import { watchTogether } from 'apps/modern/features/watchTogether/watchTogether';

/** Opens the window for watching together over the home page. The app comes here, also with an address that another app shared. */
const Together: FC = () => {
    const [ params ] = useSearchParams();
    const shared = params.get('share');
    useEffect(() => {
        if (shared) watchTogether.openShared(shared);
        else watchTogether.openPanel();
    }, [ shared ]);
    return <Navigate to='/home' replace />;
};

export default Together;
