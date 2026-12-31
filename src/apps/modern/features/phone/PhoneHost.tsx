import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useIsConnectionLost } from '../connection/useConnection';
import { useDevices } from '../notifications/api';
import { turnOnPush } from '../notifications/push';
import CardStack from '../watchTogether/CardStack';

import { useAppState } from './api';
import { keepLookInformed } from './lookInApp';
import { isInApp, isInTvApp } from './phone';
import { lendPickers } from './pickers';
import { keepWindowInformed } from './smallWindow';
import UpdateNow from './UpdateNow';

const LATER_KEY = 'pipflick-update-later';
const getOfferKey = (userId: string) => `pipflick-offer-${userId}`;

/** Asks once, in words of our own, before Android asks in its own. */
const Offer: FC<{ onDone: () => void }> = ({ onDone }) => {
    const { api, user } = useApi();
    const { data: devices } = useDevices();
    const [ isBusy, setIsBusy ] = useState(false);
    const onYes = useCallback(() => {
        setIsBusy(true);
        turnOnPush(api!, user!.Id!).then(isOn => toast(globalize.translate(isOn ? 'PhoneOfferDone' : 'PhoneOfferNo'))).catch((err: unknown) => {
            console.warn('[Phone] notifications were not turned on', err);
            toast(globalize.translate('NoticeTurnOnFailed'));
        }).finally(onDone);
    }, [ api, onDone, user ]);

    if (!devices || devices.Devices.some(i => i.IsThis)) return null;
    return (
        <CardStack isPatient>
            <Paper elevation={8} role='region' aria-label={globalize.translate('PhoneNotices')} sx={{ p: 2, borderRadius: 3, pointerEvents: 'auto' }}>
                <Typography sx={{ mb: 1.5, fontWeight: 600 }}>{globalize.translate('PhoneOffer')}</Typography>
                <Button variant='contained' onClick={onYes} disabled={isBusy} sx={{ mr: 1, minHeight: 48 }}>{globalize.translate(isBusy ? 'NoticeTurningOn' : 'PhoneOfferYes')}</Button>
                <Button color='inherit' onClick={onDone} disabled={isBusy} sx={{ minHeight: 48 }}>{globalize.translate('WatchTogetherNotNow')}</Button>
            </Paper>
        </CardStack>
    );
};

/** What the app has to say on the home page: that there is a newer one, and once whether it may tell what is new. */
const PhoneHost: FC = () => {
    const { user } = useApi();
    const { pathname } = useLocation();
    const { data: state, refetch } = useAppState();
    const isLost = useIsConnectionLost();
    const [ later, setLater ] = useState(() => localStorage.getItem(LATER_KEY) ?? undefined);
    const [ isAsked, setIsAsked ] = useState(false);
    const update = state?.update?.version;
    const isPutOff = update === later;
    const offerKey = user?.Id && getOfferKey(user.Id);

    useEffect(() => (isInApp() ? keepWindowInformed() : undefined), []);
    useEffect(() => (state?.canPick ? lendPickers() : undefined), [ state?.canPick ]);
    // Everybody has a look of their own
    useEffect(() => (isInApp() && user?.Id ? keepLookInformed() : undefined), [ user?.Id ]);

    const onLater = useCallback(() => {
        if (!update) return;
        localStorage.setItem(LATER_KEY, update);
        setLater(update);
    }, [ update ]);
    const onAsked = useCallback(() => {
        if (offerKey) localStorage.setItem(offerKey, '1');
        setIsAsked(true);
    }, [ offerKey ]);

    if ((!isInApp() && !isInTvApp()) || !offerKey || pathname !== '/home' || isLost) return null;
    if (state?.update && !isPutOff) {
        return (
            <CardStack isPatient>
                <UpdateNow state={state} onStarted={refetch}>
                    <Button data-tv-hide color='inherit' onClick={onLater} sx={{ mt: 1.5, minHeight: 48 }}>{globalize.translate('WatchTogetherLater')}</Button>
                </UpdateNow>
            </CardStack>
        );
    }
    // A TV shows no notifications
    return !isInApp() || isAsked || localStorage.getItem(offerKey) ? null : <Offer onDone={onAsked} />;
};

export default PhoneHost;
