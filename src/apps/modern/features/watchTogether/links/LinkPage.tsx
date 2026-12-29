import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type FC, useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import Page from 'components/Page';
import { appRouter } from 'components/router/appRouter';
import AppToolbar from 'components/toolbar/AppToolbar';

import ChatButton from '../ChatButton';
import ChatDock from '../ChatDock';
import { getChat, setChatPlace, subscribeToChat } from '../chat';
import { jumpToGroup, PresenceRow, useGroupPeople } from '../PresenceBar';
import LinkReactions from '../reactions/LinkReactions';
import { useWatchTogether } from '../useWatchTogether';
import { watchTogether } from '../watchTogether';
import WatchTogetherButton from '../WatchTogetherButton';
import { useLinkStage } from './hooks';
import LinkControls from './LinkControls';
import LinkNotice from './LinkNotice';
import { linkStage } from './linkStage';
import NoticePlace from './NoticePlace';
import { setSlots } from './slots';
import UpNext from './UpNext';

import './linkPage.scss';

/** With nothing to play for this long, the page has no reason to be there. */
const LEAVE_AFTER = 4000;
/** From this width on, the queue has room next to the chat. */
const WIDE = 1400;
/** Pixels that the picture and what belongs to it need above the chat. */
const RESERVED = 526;

const setPlace = (element: HTMLElement | null) => linkStage.setPlace(element ?? undefined);
const setPanel = (element: HTMLElement | null) => setSlots({ panel: element ?? undefined });

/** Where an invitation has room without making the picture smaller. */
const getNoticePlace = (hasAside: boolean, isChatOpen: boolean, isWide: boolean) => {
    if (hasAside) return 'aside';
    if (isChatOpen) return 'chat';
    return isWide ? 'header' : 'below';
};

/** Plays addresses. The picture lies free, everything else stands beside or below it. */
const LinkPage: FC = () => {
    const { link, phase } = useLinkStage();
    const { connectedId, isConnecting, needsClickId, isPanelOpen } = useWatchTogether();
    const { group, people, pausedBy, isPaused } = useGroupPeople();
    const { place: chatPlace } = useSyncExternalStore(subscribeToChat, getChat);
    const [ isQueueOpen, setIsQueueOpen ] = useState(true);
    /** Opened by hand, and not only there because there is room. */
    const [ isQueueWanted, setIsQueueWanted ] = useState(false);

    useEffect(() => {
        const onVisible = () => linkStage.onVisible();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            document.removeEventListener('visibilitychange', onVisible);
            // Whoever leaves the page stops watching with the group, as with a film
            if (linkStage.isOpen() && !linkStage.isGoingAway) watchTogether.disconnect();
        };
    }, []);

    const isUseless = phase === 'closed' && !isConnecting && !needsClickId;
    useEffect(() => {
        if (!isUseless) return;
        const timer = setTimeout(() => {
            void appRouter.goHome();
        }, connectedId ? LEAVE_AFTER * 2 : LEAVE_AFTER);
        return () => clearTimeout(timer);
    }, [ connectedId, isUseless ]);

    const isCrowded = chatPlace !== 'closed' && (window.innerWidth < WIDE || chatPlace === 'bottom');
    const isQueueShown = isQueueOpen && !isCrowded && !isPanelOpen;
    const isWide = useMediaQuery('(min-width: 800px)');
    const noticePlace = getNoticePlace(isQueueShown || isPanelOpen, !!group && chatPlace !== 'closed', isWide);
    const onQueue = useCallback(() => {
        if (isPanelOpen) watchTogether.closePanel();
        if (isCrowded) setChatPlace('closed');
        setIsQueueOpen(!isQueueShown);
        setIsQueueWanted(!isQueueShown);
    }, [ isCrowded, isPanelOpen, isQueueShown ]);

    return (
        <>
            {/* Tells the rest of the app that there is a new page. It stays empty, because it can't lie over the header */}
            <Page id='linkPage' isNowPlayingBarEnabled={false} />
            <div className={`linkPage ${isQueueShown || isPanelOpen ? 'linkPage-withAside' : ''}`}>
                <div className='linkPage-header'>
                    <AppToolbar
                        isDrawerAvailable={false}
                        isDrawerOpen={false}
                        isBackButtonAvailable
                        isUserMenuAvailable={false}
                        buttons={<><WatchTogetherButton /><ChatButton /></>}
                        className='linkPage-toolbar'
                    >
                        <Typography noWrap component='h1' sx={{ flex: '0 1 auto', minWidth: 0 }}>{link?.Title}</Typography>
                        {noticePlace === 'header' && <NoticePlace />}
                    </AppToolbar>
                </div>
                <div ref={setPlace} className='linkPage-picture' />
                <div className='linkPage-below'>
                    <Box sx={{ px: 1.5, '&:not(:empty)': { py: 1 } }}><LinkNotice people={people} /></Box>
                    <LinkControls people={people} isQueueOpen={isQueueShown} onQueue={onQueue} />
                    <LinkReactions />
                    {people.length > 1 && <PresenceRow people={people} pausedBy={pausedBy} isPaused={isPaused} onJump={jumpToGroup} />}
                    {noticePlace === 'below' && <NoticePlace />}
                </div>
                <div className='linkPage-aside' tabIndex={-1} data-own-keys data-own-letters={(isQueueShown && isQueueWanted) || undefined}>
                    {noticePlace === 'aside' && <NoticePlace />}
                    <div ref={setPanel} />
                    {isQueueShown && group && <UpNext group={group} />}
                </div>
                <ChatDock reserved={RESERVED} notices={noticePlace === 'chat' && <NoticePlace />} />
            </div>
        </>
    );
};

export default LinkPage;
