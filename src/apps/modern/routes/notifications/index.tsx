import Typography from '@mui/material/Typography';
import React, { type FC, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { fetchNotice } from 'apps/modern/features/notifications/api';
import NoticeList from 'apps/modern/features/notifications/NoticeList';
import { openNotice } from 'apps/modern/features/notifications/utils';
import { isInApp } from 'apps/modern/features/phone/phone';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

/** All notifications. With one in the address, which is what phones open, it goes on to what that is about. */
const Notifications: FC = () => {
    const { api, user } = useApi();
    const navigate = useNavigate();
    const [ params ] = useSearchParams();
    const openId = Number(params.get('open')) || 0;
    // Only the app has such a button. In a browser any other page could write this address
    const isJoining = params.has('join') && isInApp();

    useEffect(() => {
        if (!openId || !api || !user) return;
        let isGone = false;
        fetchNotice(api, openId).then(async notice => {
            if (!isGone) await openNotice(api, notice, navigate, user.Id, true, isJoining);
        }).catch((err: unknown) => {
            // It may have been taken back meanwhile, and the list shows what there is
            console.info('[Notifications] could not open it', err);
            if (!isGone) navigate('/notifications', { replace: true });
        });
        return () => {
            isGone = true;
        };
    }, [ api, isJoining, navigate, openId, user ]);

    return (
        <Page id='notificationsPage' className='mainAnimatedPage libraryPage' title={globalize.translate('Notices')} isBackButtonEnabled>
            <div className='socialPage' style={{ maxWidth: '45em' }}>
                <Typography variant='h1' sx={{ mb: 1, fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('Notices')}</Typography>
                {openId ? <LoadingComponent /> : <NoticeList />}
            </div>
        </Page>
    );
};

export default Notifications;
