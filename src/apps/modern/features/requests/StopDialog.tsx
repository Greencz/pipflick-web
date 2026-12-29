import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import { listNames } from '../watchTogether/utils';

import type { MediaRequest } from './types';

export interface StopAnswer {
    /** Nobody gets it, not only the one who changed their mind. */
    isForEverybody: boolean
    reason?: string
    deleteFiles: boolean
}

interface StopDialogProps {
    request: MediaRequest
    isMine: boolean
    /** Who else waits for it. */
    others: string[]
    /** An administrator, when others asked for the same. */
    canStopForAll: boolean
    onKeep: () => void
    onStop: (answer: StopAnswer) => void
}

/** What happens to it, and to what others asked for. */
const getHelp = ({ State, IsReplacement }: MediaRequest, isForEverybody: boolean, others: string[]) => {
    const isWaiting = State === 'Waiting';
    if (isForEverybody) return globalize.translate(isWaiting ? 'RequestDeclineHelp' : 'RequestStopHelp');
    if (isWaiting) return globalize.translate('RequestCancelWaitingHelp');
    if (others.length) return globalize.translate('RequestCancelOthersHelp', listNames(others));
    return globalize.translate(IsReplacement ? 'RequestCancelBetterHelp' : 'RequestCancelHelp');
};

const getTitle = ({ State, IsReplacement, Title }: MediaRequest, isForEverybody: boolean) => {
    if (isForEverybody && State === 'Waiting') return globalize.translate('RequestDeclineTitle', Title);
    return globalize.translate(IsReplacement ? 'RequestCancelBetterTitle' : 'RequestCancelTitle', Title);
};

/** Asks before something is stopped, and says what happens to what already came. */
const StopDialog: FC<StopDialogProps> = ({ request, isMine, others, canStopForAll, onKeep, onStop }) => {
    useBackToClose(true, onKeep);
    const canChoose = isMine && canStopForAll;
    const [ isForMe, setIsForMe ] = useState(isMine);
    const [ reason, setReason ] = useState('');
    const [ deleteFiles, setDeleteFiles ] = useState(false);
    const isForEverybody = !isForMe;
    const isWaiting = request.State === 'Waiting';
    const canDelete = request.CanDeleteFiles && !(canChoose && isForMe);

    const onWho = useCallback((_: ChangeEvent, value: string) => setIsForMe(value === 'me'), []);
    const onReason = useCallback((event: ChangeEvent<HTMLInputElement>) => setReason(event.target.value), []);
    const onFiles = useCallback((_: ChangeEvent, isOn: boolean) => setDeleteFiles(isOn), []);
    const onSubmit = useCallback((event: FormEvent) => {
        event.preventDefault();
        onStop({ isForEverybody, reason, deleteFiles: canDelete && deleteFiles });
    }, [ canDelete, deleteFiles, isForEverybody, onStop, reason ]);

    return (
        <Dialog open onClose={onKeep} fullWidth maxWidth='xs' aria-labelledby='stop-dialog-title'>
            <form onSubmit={onSubmit}>
                <DialogTitle id='stop-dialog-title' sx={{ overflowWrap: 'anywhere' }}>{getTitle(request, isForEverybody)}</DialogTitle>
                <DialogContent>
                    {canChoose && (
                        <RadioGroup value={isForMe ? 'me' : 'all'} onChange={onWho} aria-labelledby='stop-dialog-title' sx={{ mb: 1 }}>
                            <FormControlLabel value='me' control={<Radio />} label={globalize.translate('RequestCancelForMe')} sx={{ minHeight: 44 }} />
                            <FormControlLabel value='all' control={<Radio />} label={globalize.translate('RequestCancelForAll')} sx={{ minHeight: 44 }} />
                        </RadioGroup>
                    )}
                    <Typography sx={{ color: 'text.secondary' }}>{getHelp(request, isForEverybody, others)}</Typography>
                    {isForEverybody && (
                        <TextField
                            fullWidth
                            label={globalize.translate('RequestReason')}
                            helperText={globalize.translate('RequestReasonHelp')}
                            value={reason}
                            onChange={onReason}
                            slotProps={{ htmlInput: { maxLength: 300 } }}
                            sx={{ mt: 2.5 }}
                        />
                    )}
                    {canDelete && <FormControlLabel control={<Checkbox checked={deleteFiles} onChange={onFiles} />} label={globalize.translate('RequestDeleteFiles')} sx={{ mt: 1, minHeight: 44 }} />}
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button variant='text' color='inherit' onClick={onKeep} sx={{ minHeight: 44 }}>{globalize.translate('RequestKeep')}</Button>
                    <Button type='submit' variant='contained' color={canDelete && deleteFiles ? 'error' : 'primary'} sx={{ minHeight: 44 }}>{globalize.translate(isForEverybody && isWaiting ? 'RequestDeclineDo' : 'RequestCancelDo')}</Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default StopDialog;
