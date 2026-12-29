import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import PersonDot from '../PersonDot';
import { WaitingText } from '../PresenceBar';
import type { Person } from '../utils';
import { getSyncPlayManager, useLinkStage, useStageTime } from './hooks';
import { linkStage } from './linkStage';

const goOn = () => getSyncPlayManager()?.getController().unpause();

/** What this device or the others wait for, right below the picture. */
const LinkNotice: FC<{ people: Person[] }> = ({ people }) => {
    const { phase, problem, hold, isEmbedded } = useLinkStage();
    const { isRunning } = useStageTime();

    if (phase === 'blocked') {
        return (
            <>
                <Button fullWidth variant='contained' size='large' onClick={linkStage.tapToJoin} sx={{ minHeight: 64, fontSize: '1.3rem' }}>
                    {globalize.translate('WatchLinkTap')}
                </Button>
                {/* Some browsers only count a tap on the picture itself */}
                {isEmbedded && <Box sx={{ mt: 0.5, textAlign: 'center' }}>{globalize.translate('WatchLinkTapPicture')}</Box>}
            </>
        );
    }
    if (phase === 'error') {
        return (
            <Alert severity='error' action={<Button color='inherit' onClick={linkStage.retry} sx={{ whiteSpace: 'nowrap' }}>{globalize.translate('WatchLinkRetry')}</Button>}>
                {globalize.translate(`WatchLinkProblem${problem ?? 'Unknown'}`)}
            </Alert>
        );
    }
    if (phase === 'ended') return <Box role='status'>{globalize.translate('WatchLinkEnded')}</Box>;

    // Who still has to tap does not hold up anybody. And when the group went on without somebody, nobody waits any more
    const others = people.filter(person => (person.isStalled || person.isWaitedFor) && person.reason !== 'Blocked' && !person.isMe);
    if (others.length && !isRunning) {
        return (
            <Stack direction='row' role='status' sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1.25 }}>
                {others.slice(0, 3).map(person => <PersonDot key={person.key} name={person.name} color={person.color} size={26} />)}
                <Box sx={{ flex: '1 1 160px' }}><WaitingText people={others} /></Box>
                <Button variant='outlined' color='inherit' onClick={goOn} sx={{ minHeight: 44 }}>{globalize.translate('WatchLinkGoOn')}</Button>
            </Stack>
        );
    }
    if (hold === 'Ad') return <Box role='status'>{globalize.translate(people.length > 1 ? 'WatchLinkMyAd' : 'WatchLinkAdAlone')}</Box>;
    if (hold || phase === 'loading' || phase === 'starting') return <Box role='status'>{globalize.translate('WatchLinkLoading')}</Box>;
    return null;
};

export default LinkNotice;
