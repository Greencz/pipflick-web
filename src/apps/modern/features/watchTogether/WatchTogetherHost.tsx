import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';

import BrandMark from 'branding/BrandMark';
import layoutManager from 'components/layoutManager';
import { playbackManager } from 'components/playback/playbackmanager';
import { pluginManager } from 'components/pluginManager';
import toast from 'components/toast/toast';
import { PluginType } from 'constants/pluginType';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';
import { isPageInUse } from 'scripts/keyboardNavigation';
import { isWriting } from 'scripts/writing';
import Events from 'utils/events';

import { announceMessage } from '../phone/smallWindowChat';

import { leaveGroup, refreshGroups, reportStatus, useWatchGroups } from './api';

import CardStack from './CardStack';
import { receiveMessage } from './chat';
import HeldCard from './HeldCard';
import { heldStart, useHeldStart } from './heldStart';
import { useSlots } from './links/slots';
import { forgetPause, notePause } from './pause';
import { describePlan, getMyAnswer } from './plan/describePlan';
import PlanAnswer from './plan/PlanAnswer';
import StartCard from './plan/StartCard';
import { useStarting } from './plan/usePlanTime';
import { presence } from './presence';
import { receiveReaction } from './reactions/reactions';
import type { WatchGroup, WatchMessage, WatchUpdate } from './types';
import { useWatchTogether } from './useWatchTogether';
import { findNewlyLive, getGroupName, getWatchingNames, isInvitationCurrent, isOthersLive, listNames } from './utils';
import { watchTogether } from './watchTogether';
import WatchTogetherPanel from './WatchTogetherPanel';

const connect = (groupId: string) => {
    // The panel can be open with something half written
    watchTogether.connect(groupId).then(watchTogether.closePanel).catch(err => {
        console.error('[WatchTogether] could not join', err);
        toast(globalize.translate('WatchTogetherFailed'));
    });
};

const getMessage = (group: WatchGroup, userId?: string) => {
    if (!group.IsJoined) {
        if (group.Plan) return globalize.translate('PlanInvites', group.InvitedBy ?? '', describePlan(group.Plan));
        return group.ItemName ?
            globalize.translate('WatchTogetherInvitesItem', group.InvitedBy ?? '', group.ItemName) :
            globalize.translate('WatchTogetherInvites', group.InvitedBy ?? '');
    }
    const watching = getWatchingNames(group, userId);
    return globalize.translate(watching.length > 1 ? 'WatchTogetherAreWatching' : 'WatchTogetherIsWatching', listNames(watching), group.ItemName ?? '');
};

/** The film player and the page of an invitation have their buttons further down, and only a picture at the top. */
const BUTTONS_BELOW = [ '/video', '/invitation' ];

interface BannerProps {
    group: WatchGroup
    /** Another tab of this browser has the film. */
    isMoved?: boolean
    /** Without the picture, where there is not much room. */
    isSmall: boolean
    /** Hides it for now. An invitation waits in the panel. */
    onHide: (group: WatchGroup) => void
    onDecline: (group: WatchGroup) => void
}

const Banner: FC<BannerProps> = ({ group, isMoved, isSmall, onHide, onDecline }) => {
    const { user } = useApi();
    const onJoin = useCallback(() => connect(group.Id), [ group.Id ]);
    const onHideClick = useCallback(() => onHide(group), [ group, onHide ]);
    const onDeclineClick = useCallback(() => onDecline(group), [ group, onDecline ]);

    const isPlan = !group.IsJoined && !!group.Plan;
    const message = isMoved ? globalize.translate('WatchTogetherMoved') : getMessage(group, user?.Id);
    const hideLabel = group.IsJoined ? 'WatchTogetherNotNow' : 'WatchTogetherLater';
    const buttons = (
        <>
            {isPlan ?
                <PlanAnswer groupId={group.Id} isSmall={isSmall} /> :
                <Button variant='contained' size='large' onClick={onJoin} sx={{ flexGrow: 1, minHeight: isSmall ? 44 : 48 }}>{globalize.translate(isMoved ? 'WatchTogetherWatchHere' : 'WatchTogetherJoin')}</Button>}
            <Button data-tv-hide size='large' color='inherit' onClick={onHideClick} sx={{ minHeight: isSmall ? 44 : 48 }}>
                {globalize.translate(isMoved ? 'ButtonClose' : hideLabel)}
            </Button>
            {!group.IsJoined && !isPlan && (
                <Button size='large' color='inherit' onClick={onDeclineClick} sx={{ minHeight: isSmall ? 44 : 48 }}>{globalize.translate('WatchTogetherDecline')}</Button>
            )}
        </>
    );

    if (isSmall) {
        return (
            <Paper
                data-own-keys
                data-tv-card
                elevation={8}
                role='alert'
                className='watchTogetherCard'
                sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.75, px: 1.5, py: 1, borderRadius: 2, pointerEvents: 'auto' }}
            >
                <Typography
                    title={message}
                    sx={{ flex: '1 1 160px', minWidth: 0, display: '-webkit-box', overflow: 'hidden', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, fontSize: '0.95rem', fontWeight: 600, lineHeight: 1.3, overflowWrap: 'anywhere' }}
                >
                    {message}
                </Typography>
                <Stack direction='row' className='watchTogetherCard-actions' sx={{ flexGrow: 1, flexWrap: 'wrap', columnGap: 0.5, '& > button': { px: 1.5, whiteSpace: 'nowrap' } }}>{buttons}</Stack>
            </Paper>
        );
    }

    return (
        <Paper data-own-keys data-tv-card elevation={8} role='alert' sx={{ p: 2, borderRadius: 3, pointerEvents: 'auto' }}>
            <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
                <BrandMark kind='together' size={64} />
                <Typography sx={{ fontWeight: 600 }}>{message}</Typography>
            </Stack>
            <Stack direction='row' spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>{buttons}</Stack>
        </Paper>
    );
};

/** Covers the page until there is a click, which the browser wants before it plays sound. */
const JoinScreen: FC<{ group: WatchGroup }> = ({ group }) => {
    const { user } = useApi();
    const onJoin = useCallback(() => connect(group.Id), [ group.Id ]);
    useBackToClose(true, watchTogether.dismissClick);
    return (
        <Box
            data-own-keys
            role='dialog'
            aria-modal='true'
            sx={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1250, display: 'grid', placeItems: 'center', p: 3, bgcolor: 'rgba(7, 8, 11, 0.92)', color: '#fff', textAlign: 'center' }}
        >
            <Stack spacing={3} sx={{ alignItems: 'center', maxWidth: 440 }}>
                <BrandMark kind='together' size={150} />
                <Typography variant='h1' sx={{ fontSize: '1.8rem', fontWeight: 800, overflowWrap: 'anywhere' }}>
                    {group.ItemName ?? globalize.translate('WatchTogether')}
                </Typography>
                <Button variant='contained' size='large' onClick={onJoin} sx={{ minWidth: 240, minHeight: 72, fontSize: '1.4rem', borderRadius: 4 }}>
                    {globalize.translate('WatchTogetherJoinGroup', getGroupName(group, user?.Id))}
                </Button>
                <Button color='inherit' onClick={watchTogether.dismissClick}>{globalize.translate('WatchTogetherNotNow')}</Button>
            </Stack>
        </Box>
    );
};

/** Whether a film may open here by itself. */
/** Where the phone writes for the TV, which shows the film. */
const WRITE_PAGE = '#/write';

const isFree = () => {
    const { connectedId, isConnecting } = watchTogether.getState();
    // eslint-disable-next-line compat/compat -- where it is missing, the page counts as visible
    return !connectedId && !isConnecting && !playbackManager.isPlaying() && !document.hidden && !isPageInUse() && !isWriting() && !window.location.hash.startsWith(WRITE_PAGE);
};

const openGroup = (groupId: string) => {
    watchTogether.open(groupId).catch(err => {
        console.error('[WatchTogether] could not open the group', err);
    });
};

/** Whether another tab of this browser watches with this group, and not another device of the same person. Undefined until it is known. */
const useIsElsewhere = (group?: WatchGroup) => {
    const [ answer, setAnswer ] = useState<{ id: string, isElsewhere: boolean }>();
    useEffect(() => {
        if (!group) return;
        let isWanted = true;
        void watchTogether.isElsewhere().then(isElsewhere => {
            if (isWanted) setAnswer({ id: group.Id, isElsewhere });
        });
        return () => {
            isWanted = false;
        };
    }, [ group ]);
    return group && answer?.id === group.Id ? answer.isElsewhere : undefined;
};

/** Invitations, groups that others started, and the panel. Present on every page. */
const WatchTogetherHost: FC = () => {
    const { api, __legacyApiClient__: apiClient, user } = useApi();
    const { connectedId, isConnecting, movedId, needsClickId } = useWatchTogether();
    const { data: groups } = useWatchGroups();
    const { notices, isListed, isBellOpen, shownId, invitationId } = useSlots();
    const { pathname } = useLocation();
    const [ dismissed, setDismissed ] = useState<string[]>([]);
    const [ lateId, setLateId ] = useState<string>();
    const heldItem = useHeldStart();
    const starting = useStarting(groups, user?.Id);
    const before = useRef<WatchGroup[] | null>(null);

    useEffect(() => {
        if (!api || !apiClient || !user) return;
        const onMessage = (groupId: string, message: WatchMessage) => {
            receiveMessage(groupId, message);
            announceMessage(api, user.Id!, groupId, message).catch((err: unknown) => console.debug('[WatchTogether] the phone did not announce it', err));
        };
        const unsubscribe = apiClient.subscribe([ 'WatchTogether' ], ({ Data }) => {
            const update = Data as WatchUpdate | undefined;
            if (update?.Status) presence.receive(update.Status);
            else if (update?.Message) onMessage(update.GroupId, update.Message);
            else if (update?.Reaction) receiveReaction(update.Reaction);
            else if (update?.NextTitle) toast(globalize.translate('ChooseIsNext', update.NextTitle));
            else void refreshGroups();
        });
        // The browser keeps the list over a refresh, and a group in it may be gone by now
        void refreshGroups();
        const stop = watchTogether.start(api, apiClient);
        return () => {
            unsubscribe();
            stop();
        };
    }, [ api, apiClient, user ]);

    const connected = groups?.find(group => group.Id === connectedId);
    useEffect(() => {
        if (connected) presence.keepOnly(connected.Members.filter(member => member.IsConnected).map(member => member.UserId));
    }, [ connected ]);

    const behindMode = connected?.BehindMode;
    useEffect(() => {
        const manager = pluginManager.firstOfType(PluginType.SyncPlay)?.instance?.Manager;
        if (manager && behindMode) manager.getPlaybackCore().behindMode = behindMode;
    }, [ behindMode ]);

    useEffect(() => {
        const manager = pluginManager.firstOfType(PluginType.SyncPlay)?.instance?.Manager;
        if (!api || !connectedId || !manager) return;
        presence.start(manager, report => {
            reportStatus(api, report).catch(err => {
                console.debug('[WatchTogether] could not tell the others where this is', err);
            });
        }, () => {
            void refreshGroups();
        });
        const onState = (_e: unknown, state: string, reason: string, userId?: string) => notePause(state, reason, userId);
        Events.on(manager, 'group-state-update', onState);
        return () => {
            Events.off(manager, 'group-state-update', onState);
            forgetPause();
            presence.stop();
        };
    }, [ api, connectedId ]);

    useEffect(() => {
        if (!groups) return;
        watchTogether.noteAnswers(groups, user?.Id);
        const started = findNewlyLive(before.current ?? undefined, groups, user?.Id);
        before.current = groups;
        if (!started.length) return;

        // Something new deserves a new question
        setDismissed(ids => ids.filter(id => started.every(group => group.Id !== id)));

        const group = started[0];
        // The TV in the living room does not start what its owner opened on the phone. The card offers it
        if (layoutManager.tv && group.Members.some(member => member.UserId === user?.Id && member.IsConnected)) return;
        if (watchTogether.hasToAsk(group.Id)) return;
        if (isFree()) openGroup(group.Id);
        else if (isWriting()) setLateId(group.Id);
    }, [ groups, user?.Id ]);

    // Somebody was writing when it started. It opens when they have finished, unless they said no or it is over
    const late = groups?.find(group => group.Id === lateId);
    const isLate = !!late && isOthersLive(late, user?.Id) && late.Id !== connectedId && !dismissed.includes(late.Id);
    useEffect(() => {
        if (!lateId) return;
        if (!isLate) {
            setLateId(undefined);
            return;
        }
        const timer = setInterval(() => {
            if (!isFree()) return;
            setLateId(undefined);
            if (!watchTogether.hasToAsk(lateId)) openGroup(lateId);
        }, 500);
        return () => clearInterval(timer);
    }, [ isLate, lateId ]);

    // Nobody watches any more, so there is nothing to come in to
    const isConnectedLive = !!connected && isOthersLive(connected, user?.Id);
    useEffect(() => {
        if (isConnectedLive) return () => heldStart.drop();
    }, [ isConnectedLive ]);

    const onHide = useCallback((group: WatchGroup) => setDismissed(ids => [ ...ids, group.Id ]), []);
    /** The group does not ask again in this tab either. */
    const onHideMoved = useCallback((group: WatchGroup) => {
        watchTogether.dismissMoved();
        onHide(group);
    }, [ onHide ]);
    /** A plan that is moved deserves a new question. */
    const onHidePlan = useCallback((group: WatchGroup) => setDismissed(ids => [ ...ids, `${group.Id}${group.Plan?.StartsAt}` ]), []);
    const onDecline = useCallback((group: WatchGroup) => {
        onHide(group);
        if (!api) return;
        leaveGroup(api, group.Id).then(refreshGroups).catch(err => {
            console.error('[WatchTogether] could not decline', err);
        });
    }, [ api, onHide ]);

    const onHideHeld = useCallback(() => {
        if (connected) onHide(connected);
    }, [ connected, onHide ]);

    const isWatchingWith = (group: WatchGroup) => group.Members.some(member => member.UserId === user?.Id && member.IsConnected);
    // This person watches already, but not here
    const own = groups?.find(group => group.Id !== connectedId && isWatchingWith(group));
    const isOwnElsewhere = useIsElsewhere(own);

    if (!user || !groups) return null;

    const waiting = groups.find(group => group.Id === needsClickId);
    // As long as somebody still watches there
    const moved = groups.find(group => group.Id === movedId && group.Id !== connectedId && isWatchingWith(group))
        ?? (own && isOwnElsewhere && !dismissed.includes(own.Id) ? own : undefined);
    const banners = groups.filter(group => (
        group.Id !== connectedId
        && group.Id !== moved?.Id
        && !(group.Id === own?.Id && isOwnElsewhere === undefined)
        && group.Id !== invitationId
        && !dismissed.includes(group.Id)
        && !(group.Plan && !group.IsJoined && getMyAnswer(group.Plan, user.Id) === false)
        && (group.IsJoined ? isOthersLive(group, user.Id) : isInvitationCurrent(group, user.Id))
    ));

    const starts = starting.filter(group => (
        ![ connectedId, shownId, invitationId ].includes(group.Id) && !dismissed.includes(`${group.Id}${group.Plan?.StartsAt}`)
    ));

    const hasBanners = !isConnecting && !isListed && !isBellOpen && (!!moved || banners.length + starts.length > 0);
    const isShowingBanners = !waiting && (hasBanners || !!heldItem);
    const isAtTop = BUTTONS_BELOW.includes(pathname);
    // One at a time where somebody watches or writes, the next one comes after it
    const cards = [
        ...(heldItem ? [ <HeldCard key='held' item={heldItem} onHide={onHideHeld} /> ] : []),
        ...(hasBanners && moved ? [ <Banner key='moved' group={moved} isMoved isSmall={!!notices || isAtTop} onHide={onHideMoved} onDecline={onDecline} /> ] : []),
        ...(hasBanners ? starts.map(group => <StartCard key={`plan-${group.Id}`} group={group} onHide={onHidePlan} />) : []),
        ...(hasBanners ? banners.map(group => <Banner key={group.Id} group={group} isSmall={!!notices || isAtTop} onHide={onHide} onDecline={onDecline} />) : [])
    ].slice(0, notices || isAtTop ? 1 : 2);

    return (
        <>
            <WatchTogetherPanel />
            {waiting && <JoinScreen group={waiting} />}
            {isShowingBanners && notices && createPortal(cards, notices)}
            {isShowingBanners && !notices && <CardStack isAtTop={isAtTop}>{cards}</CardStack>}
        </>
    );
};

export default WatchTogetherHost;
