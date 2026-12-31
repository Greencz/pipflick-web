import { QRCodeSVG } from 'qrcode.react';
import React, { type FC, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { canWriteWithPhone, getFieldName, getWriteAddress } from './phoneText';

const QR_SIZE = 160;
/** A page that is just being built moves the choice around. */
const SETTLE_DELAY = 300;

interface Field {
    name: string
    /** Where the code goes, so it never covers the field. */
    place: '' | 'tvWrite-low'
    /** A panel that has room for it. */
    slot: Element | null
}

/** At the top right, or below a field that reaches as far as that. */
const getPlace = ({ right, top }: DOMRect): Field['place'] => (
    right > window.innerWidth * 0.82 && top < window.innerHeight * 0.5 ? 'tvWrite-low' : ''
);

const getField = (): Field | undefined => {
    const element = document.activeElement;
    if (!canWriteWithPhone(element)) return undefined;
    return { name: getFieldName(element), place: getPlace(element.getBoundingClientRect()), slot: element.closest('.chatDock')?.querySelector('[data-write-help]') ?? null };
};

/** While a field is chosen on the TV: a code that opens a page on the phone to write there instead. */
const TvWriteHelp: FC = () => {
    const { __legacyApiClient__: apiClient } = useApi();
    const [ field, setField ] = useState<Field>();
    const [ sessionId, setSessionId ] = useState<string>();
    const isNeeded = !!field;

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        const look = () => {
            clearTimeout(timer);
            timer = setTimeout(() => setField(getField()), SETTLE_DELAY);
        };
        look();
        document.addEventListener('focusin', look);
        document.addEventListener('focusout', look);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('focusin', look);
            document.removeEventListener('focusout', look);
        };
    }, []);

    useEffect(() => {
        if (!isNeeded || !apiClient) return;
        let isGone = false;
        apiClient.getJSON(apiClient.getUrl('Sessions', { deviceId: apiClient.deviceId() })).then((sessions: { Id: string }[]) => {
            if (!isGone) setSessionId(sessions[0]?.Id);
        }).catch((err: unknown) => console.warn('[TvWriteHelp] does not know its own session', err));
        return () => {
            isGone = true;
        };
    }, [ apiClient, isNeeded ]);

    if (!field || !sessionId || !apiClient) return null;

    return createPortal(
        <aside className={`tvWrite ${field.slot ? 'tvWrite-inline' : field.place}`}>
            <QRCodeSVG
                value={getWriteAddress(window.location.href, apiClient.serverAddress(), sessionId, field.name)}
                size={QR_SIZE}
                marginSize={2}
                level='L'
                role='img'
                aria-label={globalize.translate('TvWriteQr')}
            />
            <span>{globalize.translate('TvWrite')}</span>
        </aside>,
        field.slot ?? document.body
    );
};

export default TvWriteHelp;
