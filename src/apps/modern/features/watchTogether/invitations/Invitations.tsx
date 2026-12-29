import QrCode2 from '@mui/icons-material/QrCode2';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { format, isToday, isTomorrow, parseISO } from 'date-fns';
import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getLocale } from 'utils/dateFnsLocale';

import { refreshGroups } from '../api';

import { createInvitation, getStatus, removeInvitation, useInvitations } from './api';
import { forgetCode, getCode, keepCode } from './codes';
import ShareInvitation from './ShareInvitation';
import type { WatchInvitation } from './types';

/** "today 21:40", which is enough for something that lives for a day. */
const getEnd = (date: string) => {
    const end = parseISO(date);
    const time = format(end, 'p', { locale: getLocale() });
    if (isToday(end)) return globalize.translate('InvitationToday', time);
    if (isTomorrow(end)) return globalize.translate('InvitationTomorrow', time);
    return format(end, 'Pp', { locale: getLocale() });
};

interface OtherRowProps {
    invitation: WatchInvitation
    isMine: boolean
    isBusy: boolean
    onOff: (id: string) => void
}

/** One whose code is not known here. All that is left to do is switching it off. */
const OtherRow: FC<OtherRowProps> = ({ invitation, isMine, isBusy, onOff }) => {
    const onClick = useCallback(() => onOff(invitation.Id), [ invitation.Id, onOff ]);
    const name = isMine ? globalize.translate('WatchTogetherYou', invitation.CreatedByName) : invitation.CreatedByName;
    const end = getEnd(invitation.DateExpires);
    return (
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center', minHeight: 48 }}>
            <Typography sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{globalize.translate('InvitationFrom', name, end)}</Typography>
            <Button color='inherit' onClick={onClick} disabled={isBusy} aria-label={globalize.translate('InvitationOffWhich', name, end)} sx={{ flexShrink: 0, minHeight: 44 }}>
                {globalize.translate('InvitationOff')}
            </Button>
        </Stack>
    );
};

interface InvitationsProps {
    groupId: string
    /** Somebody already said that they want one. */
    isWanted?: boolean
}

/** Invitations for people who are not friends of anybody here: makes them, shows them and switches them off. */
const Invitations: FC<InvitationsProps> = ({ groupId, isWanted }) => {
    const { api, user } = useApi();
    const { data, refetch } = useInvitations(groupId, true);
    const invitations = data ?? [];
    /** The one on the screen. */
    const [ shown, setShown ] = useState<{ id: string, code: string, end: string }>();
    const [ isBusy, setIsBusy ] = useState(false);
    const [ message, setMessage ] = useState<{ key: string, isGood: boolean }>();
    const hasStarted = useRef(false);

    const run = useCallback(async (action: () => Promise<void>) => {
        setIsBusy(true);
        setMessage(undefined);
        try {
            await action();
        } catch (err) {
            console.error('[Invitations] did not work', getStatus(err));
            setMessage({ key: getStatus(err) === 409 ? 'InvitationTooMany' : 'WatchTogetherFailed', isGood: false });
        } finally {
            setIsBusy(false);
        }
    }, []);

    const onShow = useCallback(() => {
        void run(async () => {
            // The one that was made here before is as good as a new one
            const { data: latest } = await refetch();
            const known = latest?.find(({ Id }) => getCode(Id));
            if (known) {
                setShown({ id: known.Id, code: getCode(known.Id)!, end: known.DateExpires });
                return;
            }
            const made = await createInvitation(api!, groupId);
            keepCode(made.Id, made.Code);
            setShown({ id: made.Id, code: made.Code, end: made.DateExpires });
            await refreshGroups();
        });
    }, [ api, groupId, refetch, run ]);
    const onOff = useCallback((id: string) => {
        void run(async () => {
            await removeInvitation(api!, groupId, id).catch((err: unknown) => {
                // Somebody else was faster
                if (getStatus(err) !== 404) throw err;
            });
            forgetCode(id);
            setShown(current => current?.id === id ? undefined : current);
            setMessage({ key: 'InvitationOffDone', isGood: true });
            await refreshGroups();
        });
    }, [ api, groupId, run ]);
    const onShownOff = useCallback(() => {
        if (shown) onOff(shown.id);
    }, [ onOff, shown ]);

    useEffect(() => {
        if (!isWanted || hasStarted.current || !api) return;
        hasStarted.current = true;
        onShow();
    }, [ api, isWanted, onShow ]);

    // Somebody else in the group switched it off, or its day is over
    const isGone = !!shown && !isBusy && !!data && data.every(({ Id }) => Id !== shown.id);
    const others = invitations.filter(({ Id }) => Id !== shown?.id);

    return (
        <Stack spacing={1.5}>
            {shown && !isGone ? (
                <Paper variant='outlined' sx={{ p: 2, borderRadius: 3 }}>
                    <Stack spacing={2}>
                        <Typography role='status'>{globalize.translate('InvitationReady', getEnd(shown.end))}</Typography>
                        <ShareInvitation key={shown.id} code={shown.code} />
                        <Button color='inherit' onClick={onShownOff} disabled={isBusy} sx={{ minHeight: 44 }}>{globalize.translate('InvitationOffThis')}</Button>
                    </Stack>
                </Paper>
            ) : (
                <Button variant='outlined' size='large' startIcon={<QrCode2 />} onClick={onShow} disabled={isBusy} sx={{ minHeight: 48 }}>
                    {globalize.translate('InvitationMake')}
                </Button>
            )}
            {isGone && !message && <Alert role='status' severity='info'>{globalize.translate('InvitationOffDone')}</Alert>}
            {message && <Alert role={message.isGood ? 'status' : 'alert'} severity={message.isGood ? 'success' : 'error'}>{globalize.translate(message.key)}</Alert>}
            {others.length > 0 && (
                <div>
                    <Typography variant='h3' sx={{ fontSize: '1rem', color: 'text.secondary' }}>{globalize.translate(shown && !isGone ? 'InvitationOthers' : 'InvitationWorking')}</Typography>
                    {others.map(invitation => (
                        <OtherRow key={invitation.Id} invitation={invitation} isMine={invitation.CreatedBy === user?.Id} isBusy={isBusy} onOff={onOff} />
                    ))}
                </div>
            )}
        </Stack>
    );
};

export default Invitations;
