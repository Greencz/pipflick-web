import React, { type FC } from 'react';

import GetTheApp from 'apps/modern/features/phone/GetTheApp';
import { isInApp } from 'apps/modern/features/phone/phone';
import ThisPhone from 'apps/modern/features/phone/ThisPhone';
import Page from 'components/Page';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

/** In the app, the settings of the phone. Everywhere else, how to get the app. */
const Phone: FC = () => (
    <Page id='phonePage' className='mainAnimatedPage libraryPage' title={globalize.translate(isInApp() ? 'PhoneThis' : 'PhoneApp')} isBackButtonEnabled>
        <div className='socialPage' style={{ maxWidth: '40em' }}>
            {isInApp() ? <ThisPhone /> : <GetTheApp />}
        </div>
    </Page>
);

export default Phone;
