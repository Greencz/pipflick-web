import AddLink from '@mui/icons-material/AddLink';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Close from '@mui/icons-material/Close';
import Tune from '@mui/icons-material/Tune';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import { type Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type ComponentProps, type FC, type PropsWithChildren, useCallback, useEffect, useState } from 'react';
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
import { describePlan, getMyAnswer } from './plan/describePlan';
import PlanAnswer from './plan/PlanAnswer';
import PlanPage from './plan/PlanPage';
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
        /* On a phone the button to start stands below, so a long title keeps the width */
        <Stack direction='row' useFlexGap spacing={{ xs: 0.75, sm: 1.5 }} sx={{ alignItems: 'center', flexWrap: { xs: 'wrap', sm: 'nowrap' }, py: 1.25 }}>
            <ButtonBase onClick={onDetailsClick} sx={{ flex: '1 1 0', gap: 1.5, justifyContent: 'flex-start', minWidth: 0, minHeight: 48, borderRadius: 2, textAlign: 'start' }}>
                <Stack component='span' aria-hidden direction='row' sx={{ '& > * + *': { ml: '-10px' } }}>
                    {group.Members.filter(member => member.UserId !== user?.Id).slice(0, 3).map(member => (
                        <PersonDot key={member.UserId} name={member.Name} color={member.Color} />
                    ))}
                </Stack>
                <Box component='span' sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography component='span' noWrap sx={{ display: 'block', fontWeight: 700 }}>{getGroupName(group, user?.Id)}</Typography>
                    <Typography component='span' variant='body2' sx={{ display: 'block', color: 'text.secondary', overflowWrap: 'anywhere' }}>{describeGroup(group, user?.Id)}</Typography>
                </Box>
            </ButtonBase>
            {action && (
                <Button variant='contained' onClick={onStartClick} disabled={isBusy} sx={{ order: { xs: 1, sm: 0 }, flex: { xs: '1 0 100%', sm: '0 0 auto' }, minHeight: 44 }}>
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
    const { user } = useApi();
    const onJoinClick = useCallback(() => onJoin(group.Id), [ group.Id, onJoin ]);
    const onDeclineClick = useCallback(() => onDecline(group.Id), [ group.Id, onDecline ]);
    if (group.Plan) {
        return (
            <Stack spacing={1} sx={{ py: 1.25 }}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{globalize.translate('PlanInvites', group.InvitedBy ?? '', describePlan(group.Plan))}</Typography>
                <PlanAnswer groupId={group.Id} answer={getMyAnswer(group.Plan, user?.Id)} isSmall />
            </Stack>
        );
    }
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
        return isOpen ? createPortal(<section data-own-letters aria-labelledby='watch-together-title'>{children}</section>, panel) : null;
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

interface PageOfGroupProps extends ComponentProps<typeof GroupDetails> {
    page?: PanelPage
    onClosePage: () => void
}

/** A group, or what it plans and votes about. */
const PageOfGroup: FC<PageOfGroupProps> = ({ page, onClosePage, ...props }) => {
    const { group, item, isConnected } = props;
    if (page === 'choose') return <ChoosePage group={group} item={item} isConnected={isConnected} onPlanned={onClosePage} />;
    if (page === 'plan') return <PlanPage group={group} item={item} onDone={onClosePage} />;
    return <GroupDetails {...props} />;
};

const getTitle = (userId?: string, group?: WatchGroup, page?: PanelPage | 'link', item?: WatchItem) => {
    if (page === 'link') return globalize.translate('WatchLink');
    if (page) return globalize.translate(page === 'plan' ? 'Plan' : 'Choose');
    if (group) return getGroupName(group, userId);
    return item ? globalize.translate('WatchTogetherItem', item.name) : globalize.translate('WatchTogether');
};

/** Everything about watching together: pick people, start, and look after a group. */
const WatchTogetherPanel: FC = () => {
    const { api, user } = useApi();
    const { isPanelOpen, panelRequest, isLinkWanted, linkText, item, connectedId, panelGroupId, panelPage } = useWatchTogether();
    const { data: groups = [] } = useWatchGroups();
    const { data: people } = useWatchPeople(isPanelOpen);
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
    }, [ isPanelOpen, panelRequest ]);

    // A group of one is only worth showing while it plays, or while somebody can still come
    const joined = groups.filter(group => group.IsJoined && (group.Members.length > 1 || group.HasInvitation || group.Id === connectedId || group.Id === detailsId));
    const invitations = groups.filter(group => !group.IsJoined);
    const details = joined.find(group => group.Id === detailsId);

    const openPage = !isLinkOpen && details ? page : undefined;

    const isListed = isPanelOpen && !isLinkOpen && !details;
    const shownId = isPanelOpen && !isLinkOpen ? details?.Id : undefined;
    useEffect(() => {
        setSlots({ isListed, shownId });
    }, [ isListed, shownId ]);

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

    const onPlanNew = useCallback((userIds: string[], name: string) => {
        void run(async () => {
            // With the same people, the server gives back the group they have
            const group = await createGroup(api!, userIds);
            if (name) await updateGroup(api!, group.Id, name, group.BehindMode);
            await refreshGroups();
            setDetailsId(group.Id);
            setIsFromList(true);
            setPage('plan');
        });
    }, [ api, run ]);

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
    const onPlan = useCallback(() => setPage('plan'), []);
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
    useBackToClose(isPanelOpen && !!openPage, onClosePage);
    useBackToClose(isPanelOpen && isLinkOpen, onCloseLink);

    let onUp = onBack;
    if (isLinkOpen) onUp = onCloseLink;
    else if (openPage) onUp = onClosePage;

    const title = getTitle(user?.Id, details, isLinkOpen ? 'link' : openPage, item);

    return (
        <Frame isOpen={isPanelOpen}>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center', pl: details || isLinkOpen ? 1 : 3, pr: 1, pt: 1.5 }}>
                {(details || isLinkOpen) && (
                    <IconButton onClick={onUp} aria-label={globalize.translate('ButtonBack')} sx={{ width: 44, height: 44 }}><ArrowBack /></IconButton>
                )}
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography id='watch-together-title' variant='h2' sx={{ fontSize: '1.35rem', fontWeight: 700, overflowWrap: 'anywhere' }}>{title}</Typography>
                    {/* With more than one group, it matters for whom this is */}
                    {openPage && details && (
                        <Typography variant='body2' noWrap sx={{ color: 'text.secondary' }}>{globalize.translate('WatchTogetherWith', getGroupName(details, user?.Id))}</Typography>
                    )}
                </Box>
                <IconButton onClick={watchTogether.closePanel} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            {/* Below the form is room for an invitation, close enough to be above the keyboard of a phone */}
            <DialogContent sx={isLinkOpen ? { flexGrow: 0 } : undefined}>
                {hasFailed && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('WatchTogetherFailed')}</Alert>}

                {isLinkOpen && <WatchLinkForm key={panelRequest} onLink={onLink} first={linkText} isWanted />}
                {!isLinkOpen && details && (
                    <PageOfGroup
                        key={details.Id}
                        page={page}
                        onClosePage={onClosePage}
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
                        onPlan={onPlan}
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
                        <NewGroup groups={joined} people={people} item={item} isBusy={isBusy} onCreate={onCreate} onPlan={onPlanNew} onCreateAlone={onCreateAlone} onUse={onUse} />
                    </Stack>
                )}
            </DialogContent>
            {/* Beside a video the page has a place of its own */}
            {!isListed && !panel && <Box sx={{ flexShrink: 0, '& > :not(:empty)': { p: 2 } }}><NoticePlace /></Box>}
        </Frame>
    );
};

export default WatchTogetherPanel;
