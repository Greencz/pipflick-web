import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import NoticeChoices from 'apps/modern/features/notifications/NoticeChoices';
import PushSettings from 'apps/modern/features/notifications/PushSettings';
import Page from 'components/Page';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

const NotificationSettings: FC = () => (
    <Page id='notificationSettingsPage' className='mainAnimatedPage libraryPage' title={globalize.translate('NoticeSettings')} isBackButtonEnabled>
        <div className='socialPage' style={{ maxWidth: '45em' }}>
            <Typography variant='h1' sx={{ mb: 3, fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('NoticeSettings')}</Typography>
            <PushSettings />
            <NoticeChoices />
        </div>
    </Page>
);

export default NotificationSettings;
