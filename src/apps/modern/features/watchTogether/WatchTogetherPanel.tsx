import AddLink from '@mui/icons-material/AddLink';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Close from '@mui/icons-material/Close';
import Tune from '@mui/icons-material/Tune';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import { type Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type FC, type PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';

import BrandMark from 'branding/BrandMark';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import { createGroup, leaveGroup, refreshGroups, updateGroup, useWatchGroups, useWatchPeople } from './api';
import ChoosePage from './choose/ChoosePage';
import GroupDetails from './GroupDetails';
import NoticePlace from './links/NoticePlace';
import { setSlots, useSlots } from './links/slots';
import type { CheckedLink } from './links/types';
import WatchLinkForm from './links/WatchLinkForm';
import NewGroup from './NewGroup';
import PersonDot from './PersonDot';
import type { WatchGroup, WatchItem } from './types';
import { useWatchTogether } from './useWatchTogether';
import { describeGroup, getGroupName, getStartLabel } from './utils';
import { type PanelPage, watchTogether } from './watchTogether';

interface GroupRowProps {
    group: WatchGroup
    item?: WatchItem
    isBusy: boolean
    onStart: (groupId: string, item?: WatchItem) => void
    onDetails: (groupId: string) => void
}

const GroupRow: FC<GroupRowProps> = ({ group, item, isBusy, onStart, onDetails }) => {
    const { user } = useApi();
    const onStartClick = useCallback(() => onStart(group.Id, item), [ group.Id, item, onStart ]);
    const onDetailsClick = useCallback(() => onDetails(group.Id), [ group.Id, onDetails ]);

    const action = getStartLabel(group, item, user?.Id);

    return (
        <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center', py: 1.25 }}>
            <Stack direction='row' sx={{ '& > * + *': { ml: '-10px' } }}>
                {group.Members.filter(member => member.UserId !== user?.Id).slice(0, 3).map(member => (
                    <PersonDot key={member.UserId} name={member.Name} color={member.Color} />
                ))}
            </Stack>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: 700 }}>{getGroupName(group, user?.Id)}</Typography>
                <Typography variant='body2' sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{describeGroup(group, user?.Id)}</Typography>
            </Box>
            {action && (
                <Button variant='contained' onClick={onStartClick} disabled={isBusy} sx={{ flexShrink: 0, minHeight: 44 }}>
                    {globalize.translate(action)}
                </Button>
            )}
            <IconButton onClick={onDetailsClick} aria-label={globalize.translate('WatchTogetherSettings', getGroupName(group, user?.Id))} sx={{ width: 44, height: 44 }}>
                <Tune />
            </IconButton>
        </Stack>
    );
};

interface InvitationRowProps {
    group: WatchGroup
    isBusy: boolean
    onJoin: (groupId: string) => void
    onDecline: (groupId: string) => void
}

/** An invitation that was put aside. */
const InvitationRow: FC<InvitationRowProps> = ({ group, isBusy, onJoin, onDecline }) => {
    const onJoinClick = useCallback(() => onJoin(group.Id), [ group.Id, onJoin ]);
    const onDeclineClick = useCallback(() => onDecline(group.Id), [ group.Id, onDecline ]);
    return (
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center', py: 1.25 }}>
            <Typography sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                {group.ItemName ?
                    globalize.translate('WatchTogetherInvitesItem', group.InvitedBy ?? '', group.ItemName) :
                    globalize.translate('WatchTogetherInvites', group.InvitedBy ?? '')}
            </Typography>
            <Button variant='contained' onClick={onJoinClick} disabled={isBusy} sx={{ flexShrink: 0, minHeight: 44 }}>{globalize.translate('WatchTogetherJoin')}</Button>
            <IconButton onClick={onDeclineClick} disabled={isBusy} aria-label={globalize.translate('WatchTogetherDecline')} title={globalize.translate('WatchTogetherDecline')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
        </Stack>
    );
};

/** A dialog, except where it would lie on top of the player of a video site. There it stands beside it. */
const Frame: FC<PropsWithChildren<{ isOpen: boolean }>> = ({ isOpen, children }) => {
    const isSmallScreen = useMediaQuery((t: Theme) => t.breakpoints.down('sm'));
    const { panel } = useSlots();
    if (panel) {
        return isOpen ? createPortal(<section aria-labelledby='watch-together-title'>{children}</section>, panel) : null;
    }
    return (
        <Dialog
            open={isOpen}
            onClose={watchTogether.closePanel}
            fullWidth
            maxWidth='xs'
            fullScreen={isSmallScreen}
            aria-labelledby='watch-together-title'
            sx={{ zIndex: 1300 }}
        >
            {children}
        </Dialog>
    );
};

/** Everything about watching together: pick people, start, and look after a group. */
const WatchTogetherPanel: FC = () => {
    const { api, user } = useApi();
    const { isPanelOpen, isLinkWanted, item, connectedId, panelGroupId, panelPage } = useWatchTogether();
    const { data: groups = [] } = useWatchGroups();
    const { data: people = [] } = useWatchPeople(isPanelOpen);
    const { panel } = useSlots();
    const navigate = useNavigate();

    const [ detailsId, setDetailsId ] = useState<string>();
    /** Whether the group was chosen from the list, so there is a way back to it. */
    const [ isFromList, setIsFromList ] = useState(false);
    const [ createdId, setCreatedId ] = useState<string>();
    /** The group that was made for an invitation. */
    const [ invitingId, setInvitingId ] = useState<string>();
    /** Asks for an address. */
    const [ isLinkOpen, setIsLinkOpen ] = useState(false);
    /** What the page of a group shows instead of the group. */
    const [ page, setPage ] = useState<PanelPage>();
    const [ isBusy, setIsBusy ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    useEffect(() => {
        if (!isPanelOpen) return;
        setDetailsId(panelGroupId ?? (connectedId && !item && !isLinkWanted ? connectedId : undefined));
        setIsLinkOpen(!!isLinkWanted);
        setPage(panelPage);
        setIsFromList(false);
        setCreatedId(undefined);
        setInvitingId(undefined);
        setHasFailed(false);
        // Only where to start, connecting later must not switch the page
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ isPanelOpen ]);

    // A group of one is only worth showing while it plays, or while somebody can still come
    const joined = groups.filter(group => group.IsJoined && (group.Members.length > 1 || group.HasInvitation || group.Id === connectedId || group.Id === detailsId));
    const invitations = groups.filter(group => !group.IsJoined);
    const details = joined.find(group => group.Id === detailsId);

    const isChoosing = !isLinkOpen && !!details && page === 'choose';

    const isListed = isPanelOpen && !isLinkOpen && !details;
    useEffect(() => {
        setSlots({ isListed });
    }, [ isListed ]);

    const run = useCallback(async (action: () => Promise<void>) => {
        setIsBusy(true);
        setHasFailed(false);
        try {
            await action();
        } catch (err) {
            console.error('[WatchTogether] could not start', err);
            setHasFailed(true);
        } finally {
            setIsBusy(false);
        }
    }, []);

    const onStart = useCallback((groupId: string, startItem?: WatchItem) => {
        void run(async () => {
            await watchTogether.connect(groupId, startItem);
            watchTogether.closePanel();
        });
    }, [ run ]);

    const onJoin = useCallback((groupId: string) => onStart(groupId), [ onStart ]);
    const onDecline = useCallback((groupId: string) => {
        void run(async () => {
            await leaveGroup(api!, groupId);
            await refreshGroups();
        });
    }, [ api, run ]);

    const onCreate = useCallback((userIds: string[], name: string) => {
        void run(async () => {
            const group = await createGroup(api!, userIds);
            if (name) await updateGroup(api!, group.Id, name, group.BehindMode);
            await refreshGroups();
            // When starting fails, the group is still there to try again
            setCreatedId(group.Id);
            setDetailsId(group.Id);
            if (!item) return;
            await watchTogether.connect(group.Id, item);
            watchTogether.closePanel();
            toast(globalize.translate('WatchTogetherCreated'));
        });
    }, [ api, item, run ]);

    const onCreateAlone = useCallback(() => {
        void run(async () => {
            const group = await createGroup(api!, []);
            await refreshGroups();
            setInvitingId(group.Id);
            setDetailsId(group.Id);
            setIsFromList(true);
        });
    }, [ api, run ]);

    const onDetails = useCallback((groupId: string) => {
        setDetailsId(groupId);
        setIsFromList(true);
    }, []);
    const onUse = useCallback((groupId: string) => {
        if (item) onStart(groupId, item);
        else onDetails(groupId);
    }, [ item, onDetails, onStart ]);

    const onOpenLink = useCallback(() => setIsLinkOpen(true), []);
    const onCloseLink = useCallback(() => setIsLinkOpen(false), []);
    const onChoose = useCallback(() => setPage('choose'), []);
    const onClosePage = useCallback(() => setPage(undefined), []);
    const onLink = useCallback(async (link: CheckedLink) => {
        const target = detailsId ?? connectedId;
        if (!target) {
            // Now the people. They are asked for on the page below this one
            watchTogether.chooseLink(link);
            setIsLinkOpen(false);
            return;
        }
        if (target === connectedId) await watchTogether.addToQueue({ link });
        else await watchTogether.connect(target, watchTogether.getLinkItem(link));
        watchTogether.closePanel();
    }, [ connectedId, detailsId ]);

    const onChooseFilm = useCallback(() => {
        watchTogether.closePanel();
        navigate('/home');
    }, [ navigate ]);

    const onBack = useCallback(() => {
        setDetailsId(undefined);
        setIsFromList(false);
    }, []);
    const onError = useCallback(() => setHasFailed(true), []);

    useBackToClose(isPanelOpen, watchTogether.closePanel);
    useBackToClose(isPanelOpen && !!details && isFromList, onBack);
    useBackToClose(isPanelOpen && isChoosing, onClosePage);
    useBackToClose(isPanelOpen && isLinkOpen, onCloseLink);

    let onUp = onBack;
    if (isLinkOpen) onUp = onCloseLink;
    else if (isChoosing) onUp = onClosePage;

    let title = globalize.translate('WatchTogether');
    if (isLinkOpen) title = globalize.translate('WatchLink');
    else if (isChoosing) title = globalize.translate('Choose');
    else if (details) title = getGroupName(details, user?.Id);
    else if (item) title = globalize.translate('WatchTogetherItem', item.name);

    return (
        <Frame isOpen={isPanelOpen}>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center', pl: details || isLinkOpen ? 1 : 3, pr: 1, pt: 1.5 }}>
                {(details || isLinkOpen) && (
                    <IconButton onClick={onUp} aria-label={globalize.translate('ButtonBack')} sx={{ width: 44, height: 44 }}><ArrowBack /></IconButton>
                )}
                <Typography id='watch-together-title' variant='h2' sx={{ flexGrow: 1, fontSize: '1.35rem', fontWeight: 700, overflowWrap: 'anywhere' }}>{title}</Typography>
                <IconButton onClick={watchTogether.closePanel} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            {/* Below the form is room for an invitation, close enough to be above the keyboard of a phone */}
            <DialogContent sx={isLinkOpen ? { flexGrow: 0 } : undefined}>
                {hasFailed && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('WatchTogetherFailed')}</Alert>}

                {isLinkOpen && <WatchLinkForm onLink={onLink} isWanted />}
                {isChoosing && <ChoosePage key={details.Id} group={details} item={item} isConnected={details.Id === connectedId} />}
                {!isLinkOpen && details && !isChoosing && (
                    <GroupDetails
                        key={details.Id}
                        group={details}
                        item={item}
                        isNew={details.Id === createdId}
                        isInvitationWanted={details.Id === invitingId}
                        isConnected={details.Id === connectedId}
                        isBusy={isBusy}
                        onStart={onStart}
                        onChooseFilm={onChooseFilm}
                        onLeft={onBack}
                        onLink={onOpenLink}
                        onChoose={onChoose}
                        onError={onError}
                    />
                )}
                {!isLinkOpen && !details && (
                    <Stack spacing={3}>
                        {!joined.length && !invitations.length && <Box sx={{ alignSelf: 'center' }}><BrandMark kind='together' size={140} /></Box>}
                        {!item && (
                            <Button variant='contained' size='large' startIcon={<AddLink />} onClick={onOpenLink} sx={{ minHeight: 52 }}>{globalize.translate('WatchLink')}</Button>
                        )}
                        {invitations.length > 0 && (
                            <Box>
                                <Typography variant='h3' sx={{ fontSize: '1rem', color: 'text.secondary' }}>{globalize.translate('WatchTogetherInvitations')}</Typography>
                                {invitations.map(group => <InvitationRow key={group.Id} group={group} isBusy={isBusy} onJoin={onJoin} onDecline={onDecline} />)}
                            </Box>
                        )}
                        {joined.length > 0 && (
                            <Box>
                                <Typography variant='h3' sx={{ fontSize: '1rem', color: 'text.secondary' }}>{globalize.translate('WatchTogetherYourGroups')}</Typography>
                                {joined.map(group => (
                                    <GroupRow key={group.Id} group={group} item={item} isBusy={isBusy} onStart={onStart} onDetails={onDetails} />
                                ))}
                            </Box>
                        )}
                        <NewGroup groups={joined} people={people} item={item} isBusy={isBusy} onCreate={onCreate} onCreateAlone={onCreateAlone} onUse={onUse} />
                    </Stack>
                )}
            </DialogContent>
            {/* Beside a video the page has a place of its own */}
            {!isListed && !panel && <Box sx={{ flexShrink: 0, '& > :not(:empty)': { p: 2 } }}><NoticePlace /></Box>}
        </Frame>
    );
};

export default WatchTogetherPanel;
