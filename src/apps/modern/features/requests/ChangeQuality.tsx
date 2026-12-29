import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { listNames } from '../watchTogether/utils';

import { changeQuality } from './api';
import { getExpectation, getQualityName, isBetter } from './quality';
import QualityCards from './QualityCards';
import type { MediaKind, MediaQuality, QualityOffer } from './types';
import { getErrorText, getOutcomeText } from './utils';

interface ChangeQualityProps {
    kind: MediaKind
    externalId: number
    offer: QualityOffer
    /** What it comes in now, or what is here. */
    current?: MediaQuality | null
    minutes?: number | null
    /** It can be watched already, and stays until the better one came. */
    isHere: boolean
    /** Who else waits for it. */
    others: string[]
    onClose: () => void
}

/** Chooses another quality, and says what that means before anything happens. */
const ChangeQuality: FC<ChangeQualityProps> = ({ kind, externalId, offer, current, minutes, isHere, others, onClose }) => {
    const { api } = useApi();
    const [ picked, setPicked ] = useState<MediaQuality>();
    const [ isBusy, setIsBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    // The player makes the picture smaller by itself when the connection is slow, so nobody needs a worse file
    const qualities = offer.Qualities.map(i => i.Quality).filter(i => isHere ? isBetter(i, current) : i !== current);
    const chosen = picked ?? (qualities.length === 1 ? qualities[0] : undefined);
    const time = chosen && getExpectation(offer, chosen, minutes).time;

    const onChange = useCallback(() => {
        if (!api || !chosen) return;
        setIsBusy(true);
        setError(undefined);
        changeQuality(api, kind, externalId, chosen).then(outcome => {
            if (outcome === 'OnItsWay') onClose();
            else setError(getOutcomeText(outcome));
        }).catch((err: unknown) => {
            console.error('[ChangeQuality] did not work', err);
            setError(getErrorText(err));
        }).finally(() => setIsBusy(false));
    }, [ api, chosen, externalId, kind, onClose ]);

    if (!offer.CanChange || !qualities.length) {
        const name = current ? getQualityName(current) : '';
        return (
            <Stack spacing={2} sx={{ mt: 2 }}>
                <Typography>{globalize.translate(offer.CanChange && current ? 'QualityNothingBetter' : 'QualityCannotChange', name)}</Typography>
                <Button variant='outlined' color='inherit' onClick={onClose} sx={{ minHeight: 44, alignSelf: 'flex-start' }}>{globalize.translate('ButtonBack')}</Button>
            </Stack>
        );
    }

    let meaning = 'QualityChangeRestart';
    if (isHere) meaning = 'QualityChangeHere';
    else if (kind === 'Series') meaning = 'QualityChangeSeries';
    return (
        <>
            <QualityCards offer={offer} qualities={qualities} chosen={chosen} minutes={minutes} title={globalize.translate(isHere ? 'QualityBetterTitle' : 'QualityChangeTitle')} onChoose={setPicked} />
            <Typography sx={{ mt: 1.5 }}>{globalize.translate(meaning)}</Typography>
            {others.length > 0 && <Typography sx={{ mt: 1 }}>{globalize.translate(others.length === 1 ? 'QualityChangeOther' : 'QualityChangeOthers', listNames(others))}</Typography>}
            {error && <Alert severity='error' sx={{ mt: 2 }}>{error}</Alert>}
            <Stack direction='row' sx={{ mt: 2, gap: 1, flexWrap: 'wrap' }}>
                <Button variant='contained' disabled={!chosen || isBusy} onClick={onChange} sx={{ minHeight: 48 }}>
                    {[ globalize.translate('RequestGetIn', chosen ? getQualityName(chosen) : '…'), time && globalize.translate('RequestAbout', time) ].filter(Boolean).join(' · ')}
                </Button>
                <Button variant='outlined' color='inherit' disabled={isBusy} onClick={onClose} sx={{ minHeight: 48 }}>{current ? globalize.translate('QualityKeep', getQualityName(current)) : globalize.translate('ButtonBack')}</Button>
            </Stack>
        </>
    );
};

export default ChangeQuality;
