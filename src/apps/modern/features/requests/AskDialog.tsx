import Close from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { askFor } from './api';
import MediaPoster from './MediaPoster';
import type { FoundMedia, MediaSeasons } from './types';
import { getErrorText, getStateText } from './utils';

const SEASONS: { value: MediaSeasons, text: string }[] = [
    { value: 'All', text: 'RequestSeasonsAll' },
    { value: 'First', text: 'RequestSeasonsFirst' },
    { value: 'Latest', text: 'RequestSeasonsLatest' }
];

interface AskDialogProps {
    media: FoundMedia
    onClose: () => void
}

/** What a film or series is about, and the button to ask for it. */
const AskDialog: FC<AskDialogProps> = ({ media, onClose }) => {
    const { api, user } = useApi();
    const [ seasons, setSeasons ] = useState<MediaSeasons>('All');
    const [ isBusy, setIsBusy ] = useState(false);
    const [ isDone, setIsDone ] = useState(false);
    const [ error, setError ] = useState<string>();
    const isAdministrator = !!user?.Policy?.IsAdministrator;

    const onSeasons = useCallback((_: ChangeEvent, value: string) => setSeasons(value as MediaSeasons), []);
    const onAsk = useCallback(() => {
        if (!api) return;
        setIsBusy(true);
        setError(undefined);
        askFor(api, media.Kind, media.ExternalId, seasons).then(() => setIsDone(true)).catch((err: unknown) => {
            console.error('[AskDialog] could not ask', err);
            setError(getErrorText(err));
        }).finally(() => setIsBusy(false));
    }, [ api, media.ExternalId, media.Kind, seasons ]);

    const canAsk = !isDone && (media.State === 'None' || media.State === 'Declined');
    const kind = globalize.translate(media.Kind === 'Movie' ? 'RequestFilm' : 'RequestSeries');

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth='sm' aria-labelledby='ask-dialog-title'>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'flex-start', pl: 3, pr: 1, pt: 1.5 }}>
                <Stack sx={{ flexGrow: 1, minWidth: 0, pt: 1 }}>
                    <Typography id='ask-dialog-title' variant='h2' sx={{ fontSize: '1.35rem', fontWeight: 700, overflowWrap: 'anywhere' }}>{media.Title}</Typography>
                    <Typography sx={{ color: 'text.secondary' }}>{[ media.Year, kind ].filter(Boolean).join(', ')}</Typography>
                </Stack>
                <IconButton onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            <DialogContent>
                <Stack direction='row' spacing={2} sx={{ mb: 2 }}>
                    <div style={{ width: '7.5em', flexShrink: 0 }}><MediaPoster title={media.Title} url={media.PosterUrl} /></div>
                    <Typography sx={{ maxHeight: '14em', overflowY: 'auto' }}>{media.Overview || globalize.translate('RequestNoOverview')}</Typography>
                </Stack>
                {canAsk && media.SeasonCount > 1 && (
                    <RadioGroup value={seasons} onChange={onSeasons} aria-label={globalize.translate('RequestSeasons')} sx={{ mb: 2 }}>
                        {SEASONS.map(({ value, text }) => (
                            <FormControlLabel key={value} value={value} control={<Radio />} label={globalize.translate(text, media.SeasonCount)} sx={{ minHeight: 44 }} />
                        ))}
                    </RadioGroup>
                )}
                {error && <Alert severity='error' sx={{ mb: 2 }}>{error}</Alert>}
                {canAsk && (
                    <Button variant='contained' fullWidth disabled={isBusy} onClick={onAsk} sx={{ minHeight: 48 }}>
                        {globalize.translate(isAdministrator ? 'RequestGet' : 'RequestAsk')}
                    </Button>
                )}
                {isDone && <Alert severity='success'>{globalize.translate(isAdministrator ? 'RequestGetDone' : 'RequestAskDone')}</Alert>}
                {!isDone && !canAsk && <Alert severity='info'>{getStateText(media.State, media.Progress)}</Alert>}
            </DialogContent>
        </Dialog>
    );
};

export default AskDialog;
