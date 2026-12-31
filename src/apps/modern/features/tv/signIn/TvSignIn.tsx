import { QRCodeSVG } from 'qrcode.react';
import React, { type FC, useEffect, useState } from 'react';

import globalize from 'lib/globalize';

import { formatCode, getSignInAddress, type QuickConnectServer, watchQuickConnect } from './quickConnect';

const QR_SIZE = 270;

export interface TvSignInProps {
    server: QuickConnectServer
    serverAddress: string
    onApproved: (secret: string) => void
    onPassword: () => void
    onSwitchedOff: () => void
    /** Only where there is a page to choose another one. */
    onOther?: () => void
}

/** A code to scan or to type on the phone, so nobody writes a password with the arrows. */
const TvSignIn: FC<TvSignInProps> = ({ server, serverAddress, onApproved, onPassword, onSwitchedOff, onOther }) => {
    const [ code, setCode ] = useState<string>();
    const [ isInTrouble, setInTrouble ] = useState(false);

    useEffect(() => watchQuickConnect(server, {
        onCode: setCode,
        onApproved,
        onSwitchedOff,
        onTrouble: setInTrouble
    }), [ onApproved, onSwitchedOff, server ]);

    return (
        <section className='tvSignIn'>
            <h1>{globalize.translate('TvSignInTitle')}</h1>
            <div className='tvSignIn-ways'>
                <div className='tvSignIn-scan'>
                    <div className='tvSignIn-qr'>
                        {code && (
                            <QRCodeSVG
                                value={getSignInAddress(window.location.href, serverAddress, code)}
                                size={QR_SIZE}
                                level='M'
                                role='img'
                                aria-label={globalize.translate('TvSignInQr')}
                            />
                        )}
                    </div>
                    <div className='tvSignIn-scanText'>{globalize.translate('TvSignInScan')}</div>
                </div>
                <div className='tvSignIn-type'>
                    <p>{globalize.translate('TvSignInCode')}</p>
                    <div className='tvSignIn-code'>{code ? formatCode(code) : '… …'}</div>
                    <p role='status'>{globalize.translate(isInTrouble ? 'TvSignInTrouble' : 'TvSignInWaiting')}</p>
                    <div className='tvSignIn-buttons'>
                        <button type='button' className='tvSignIn-button' onClick={onPassword}>{globalize.translate('TvSignInPassword')}</button>
                        {onOther && <button type='button' className='tvSignIn-button' onClick={onOther}>{globalize.translate('TvSignInOther')}</button>}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default TvSignIn;
