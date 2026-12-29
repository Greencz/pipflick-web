import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import BrandMark from 'branding/BrandMark';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { refreshGroups, useWatchGroups } from '../api';
import PersonDot from '../PersonDot';
import { setSlots } from '../links/slots';
import { answerPlan } from '../plan/api';
import { describePlan, getMyAnswer } from '../plan/describePlan';
import PlanAnswer from '../plan/PlanAnswer';
import { useWatchTogether } from '../useWatchTogether';
import { describeGroup, getGroupName } from '../utils';
import { watchTogether } from '../watchTogether';

import { getInvitationProblem, getStatus, joinInvitation, openInvitation } from './api';
import type { InvitationPreview, InvitationProblem } from './types';

/** What they are watching can change while somebody makes up their mind. */
const LOOK_AGAIN = 20 * 1000;

/** Codes that led into their group in this tab. Whoever comes back from the film wants to go on, and not to join again. */
const usedCodes = new Set<string>();

export const wasUsed = (code: string) => usedCodes.has(code);

const ToHome: FC = () => (
    <Button component={Link} to='/home' replace variant='outlined' size='large' sx={{ minWidth: 220, minHeight: 48 }}>{globalize.translate('BarHome')}</Button>
);

/** Looks up what a code is about. Not a query, because the browser would save the code with it. */
const usePreview = (code: string) => {
    const { api, user } = useApi();
    const [ preview, setPreview ] = useState<InvitationPreview>();
    const [ problem, setProblem ] = useState<InvitationProblem>();
    const [ attempt, setAttempt ] = useState(0);
    const isReady = !!api && !!user;

    useEffect(() => {
        if (!isReady) return;
        let isGone = false;
        let timer: ReturnType<typeof setTimeout>;
        const look = () => {
            openInvitation(api, code).then(found => {
                if (isGone) return;
                setPreview(found);
                setProblem(undefined);
                timer = setTimeout(look, LOOK_AGAIN);
            }).catch((err: unknown) => {
                if (isGone) return;
                console.info('[Invitation] could not open it', getStatus(err));
                setPreview(undefined);
                setProblem(getInvitationProblem(err));
            });
        };
        look();
        return () => {
            isGone = true;
            clearTimeout(timer);
        };
    }, [ api, attempt, code, isReady ]);

    const retry = useCallback(() => {
        setProblem(undefined);
        setAttempt(count => count + 1);
    }, []);
    return { preview, problem, setProblem, retry };
};

interface ProblemProps {
    problem: InvitationProblem
    onRetry: () => void
}

const ProblemText: FC<ProblemProps> = ({ problem, onRetry }) => (
    <>
        <Typography role='alert' variant='h1' sx={{ fontSize: '1.35rem', fontWeight: 700 }}>
            {globalize.translate(problem === 'NoAccess' ? 'MessageSyncPlayLibraryAccessDenied' : `InvitationProblem${problem}`)}
        </Typography>
        {problem === 'NoAccess' && <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('InvitationNoAccessHelp')}</Typography>}
        {(problem === 'NoAnswer' || problem === 'NoAccess') && (
            <Button variant='contained' size='large' onClick={onRetry} sx={{ minWidth: 220, minHeight: 48 }}>{globalize.translate('TryAgain')}</Button>
        )}
        <ToHome />
    </>
);

/** Who invites to what, and one button. */
const InvitationCard: FC<{ code: string }> = ({ code }) => {
    const { api, user } = useApi();
    const navigate = useNavigate();
    const { connectedId } = useWatchTogether();
    const { data: groups } = useWatchGroups();
    const { preview, problem, setProblem, retry } = usePreview(code);
    const [ isBusy, setIsBusy ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    const previewId = preview?.Group.Id;
    // This page has the buttons already
    useEffect(() => {
        setSlots({ invitationId: previewId });
        return () => setSlots({ invitationId: undefined });
    }, [ previewId ]);

    const openGroup = useCallback(async (groupId: string) => {
        await refreshGroups();
        navigate('/home', { replace: true });
        watchTogether.openPanel(undefined, groupId);
    }, [ navigate ]);

    const join = useCallback(async (groupId: string, isComing: boolean) => {
        // Otherwise its film opens by itself as soon as this account is in the group, and once more from here
        watchTogether.steppedAway.add(groupId);
        const group = await joinInvitation(api!, code);
        usedCodes.add(code);
        if (group.IsLive) {
            await watchTogether.connect(group.Id);
            return;
        }
        // Nobody watches right now. The film should start by itself when somebody does
        watchTogether.steppedAway.delete(groupId);
        if (isComing) {
            await answerPlan(api!, groupId, true);
            toast(globalize.translate('PlanYouCome'));
        }
        await openGroup(groupId);
    }, [ api, code, openGroup ]);

    const onJoin = useCallback(() => {
        if (!preview) return;
        setIsBusy(true);
        setHasFailed(false);
        join(preview.Group.Id, !!preview.Group.Plan).catch((err: unknown) => {
            console.error('[Invitation] could not join', getStatus(err) ?? (err as Error).message);
            const found = getInvitationProblem(err);
            if (found === 'NoAnswer') setHasFailed(true);
            else setProblem(found);
        }).finally(() => setIsBusy(false));
    }, [ join, preview, setProblem ]);

    const onOpen = useCallback(() => {
        if (previewId) void openGroup(previewId);
    }, [ openGroup, previewId ]);
    const onAnswered = useCallback((isComing: boolean) => {
        if (isComing) onOpen();
        else navigate('/home', { replace: true });
    }, [ navigate, onOpen ]);

    if (problem) return <ProblemText problem={problem} onRetry={retry} />;
    if (!preview) return <CircularProgress aria-label={globalize.translate('InvitationOpening')} />;

    const { Group: group, InvitedBy, CanWatch } = preview;
    if (!CanWatch) return <ProblemText problem='NoAccess' onRetry={retry} />;

    const current = groups?.find(({ Id }) => Id === connectedId && Id !== group.Id);
    const members = group.Members.filter(member => member.IsJoined && member.UserId !== user?.Id);
    // While they watch, the plan can wait
    const plan = group.IsLive ? undefined : group.Plan;
    // Asked by a friend as well, so there is somebody to answer
    const isKnown = group.Members.some(member => member.UserId === user?.Id);
    const joinLabel = plan ? 'PlanYes' : 'WatchTogetherJoin';
    return (
        <>
            <Typography variant='h1' sx={{ fontSize: '1.8rem', fontWeight: 800, overflowWrap: 'anywhere' }}>
                {group.IsJoined ? globalize.translate('InvitationAlreadyIn') : globalize.translate('InvitationWho', InvitedBy)}
            </Typography>
            <Stack spacing={1} sx={{ alignItems: 'center', maxWidth: '100%' }}>
                <Stack direction='row' aria-hidden sx={{ '& > * + *': { ml: '-10px' } }}>
                    {members.slice(0, 5).map(member => <PersonDot key={member.UserId} name={member.Name} color={member.Color} size={44} />)}
                </Stack>
                <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{globalize.translate('InvitationGroup', getGroupName(group, user?.Id))}</Typography>
                {plan ?
                    <Typography sx={{ fontSize: '1.2rem', overflowWrap: 'anywhere' }}>{describePlan(plan)}</Typography> :
                    <Typography sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{describeGroup(group, user?.Id)}</Typography>}
            </Stack>
            {current && <Alert severity='info'>{globalize.translate('InvitationElsewhere', getGroupName(current, user?.Id))}</Alert>}
            {hasFailed && <Alert severity='error'>{globalize.translate('WatchTogetherFailed')}</Alert>}
            {plan && <Typography sx={{ fontWeight: 700 }}>{globalize.translate('PlanAsk')}</Typography>}
            {plan && isKnown && (
                <Stack sx={{ width: '100%', maxWidth: 340 }}>
                    <PlanAnswer groupId={group.Id} answer={getMyAnswer(plan, user?.Id)} onAnswered={onAnswered} />
                </Stack>
            )}
            {group.IsJoined && !group.IsLive && (
                <Button variant={plan ? 'outlined' : 'contained'} size='large' onClick={onOpen} sx={{ minWidth: 240, minHeight: plan ? 48 : 64, fontSize: plan ? undefined : '1.3rem', borderRadius: 4 }}>
                    {globalize.translate('WatchTogetherOpenGroup')}
                </Button>
            )}
            {(group.IsLive || !isKnown || (!group.IsJoined && !plan)) && (
                <Button variant='contained' size='large' onClick={onJoin} disabled={isBusy} sx={{ minWidth: 240, minHeight: 64, fontSize: '1.3rem', borderRadius: 4 }}>
                    {globalize.translate(isBusy ? 'InvitationJoining' : joinLabel)}
                </Button>
            )}
            <Button component={Link} to='/home' replace color='inherit' size='large' sx={{ minHeight: 48 }}>{globalize.translate('WatchTogetherNotNow')}</Button>
            {user?.Name && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('InvitationSignedIn', user.Name)}</Typography>}
        </>
    );
};

const onNothing = () => { /* there is nothing to try */ };

/** A code that is missing gets the same answer as a wrong one, without asking. */
const Invitation: FC<{ code: string }> = ({ code }) => (
    <Stack spacing={3} sx={{ alignItems: 'center', width: '100%', maxWidth: 440, mx: 'auto', py: { xs: 3, sm: 6 }, textAlign: 'center' }}>
        <BrandMark kind='together' size={140} />
        {code ? <InvitationCard key={code} code={code} /> : <ProblemText problem='NotValid' onRetry={onNothing} />}
    </Stack>
);

export default Invitation;
