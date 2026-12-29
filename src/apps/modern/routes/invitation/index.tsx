import React, { type FC, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

import OpenInApp from 'apps/modern/features/phone/OpenInApp';
import { CODE_PARAM } from 'apps/modern/features/watchTogether/invitations/address';
import Invitation, { wasUsed } from 'apps/modern/features/watchTogether/invitations/InvitationCard';
import Page from 'components/Page';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

/** What the address of an invitation opens. Whoever is not signed in gets here right after they did. */
const InvitationPage: FC = () => {
    const [ params ] = useSearchParams();
    const code = params.get(CODE_PARAM) ?? '';
    // On the way back from the film
    const [ isUsed ] = useState(() => wasUsed(code));
    if (isUsed) return <Navigate to='/home' replace />;

    return (
        <Page id='invitationPage' className='mainAnimatedPage libraryPage' title={globalize.translate('Invitation')} isBackButtonEnabled={false}>
            <div className='socialPage'>
                <Invitation code={code} />
                <OpenInApp fullWidth sx={{ mt: 3 }} />
            </div>
        </Page>
    );
};

export default InvitationPage;
