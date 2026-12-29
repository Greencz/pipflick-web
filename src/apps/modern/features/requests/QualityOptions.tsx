import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { formatSize, getQualityHelp, getQualityName, QUALITIES } from './quality';
import type { MediaQuality, RequestSettings } from './types';

const TWO_HOURS = 120;

type Choice = Pick<RequestSettings, 'Qualities' | 'UsualQuality'>;

interface QualityOptionsProps extends Choice {
    sizes: RequestSettings['Sizes']
    isBusy: boolean
    /** The page asks it already. */
    hasTitle?: boolean
    onChange: (choice: Choice) => void
}

/** What people can choose from, and what they get when they don't care. */
const QualityOptions: FC<QualityOptionsProps> = ({ Qualities: chosen, UsualQuality: usual, sizes, isBusy, hasTitle, onChange }) => {
    const onQuality = useCallback((quality: MediaQuality, isOn: boolean) => {
        const next = QUALITIES.filter(i => i === quality ? isOn : chosen.includes(i));
        // The usual one has to be among them
        onChange({ Qualities: next, UsualQuality: next.includes(usual) ? usual : next[0] });
    }, [ chosen, onChange, usual ]);
    const onUsual = useCallback((event: ChangeEvent<HTMLInputElement>) => onChange({ Qualities: chosen, UsualQuality: event.target.value as MediaQuality }), [ chosen, onChange ]);

    return (
        <Stack component='fieldset' sx={{ m: 0, mb: 3, p: 0, border: 0, minWidth: 0 }}>
            <Typography component='legend' sx={hasTitle ? { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' } : { p: 0, fontWeight: 600 }}>{globalize.translate('QualitiesOffered')}</Typography>
            {!hasTitle && <Typography variant='body2' sx={{ mb: 1, color: 'text.secondary' }}>{globalize.translate('QualitiesOfferedHelp')}</Typography>}
            {QUALITIES.map(quality => {
                const size = sizes.find(i => i.Quality === quality);
                return (
                    <FormControlLabel
                        key={quality}
                        // The last one stays, because there has to be something to get
                        // eslint-disable-next-line react/jsx-no-bind
                        control={<Checkbox checked={chosen.includes(quality)} disabled={isBusy || (chosen.length === 1 && chosen[0] === quality)} onChange={(_, isOn) => onQuality(quality, isOn)} />}
                        label={(
                            <>
                                {getQualityName(quality)}
                                <Typography component='span' variant='body2' sx={{ display: 'block', color: 'text.secondary' }}>
                                    {[ getQualityHelp(quality), size && globalize.translate('QualitySizeOfFilm', formatSize(size.MegabytesPerMinute * TWO_HOURS * 1e6)) ].filter(Boolean).join(' · ')}
                                </Typography>
                            </>
                        )}
                        sx={{ minHeight: 56, mr: 0, py: 0.75 }}
                    />
                );
            })}
            <TextField select label={globalize.translate('QualityUsual')} value={usual} disabled={isBusy} onChange={onUsual} sx={{ mt: 2, maxWidth: '22em' }}>
                {chosen.map(quality => <MenuItem key={quality} value={quality} sx={{ minHeight: 44 }}>{getQualityName(quality)}</MenuItem>)}
            </TextField>
        </Stack>
    );
};

export default QualityOptions;
