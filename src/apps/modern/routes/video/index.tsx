import Box from '@mui/material/Box/Box';
import Fade from '@mui/material/Fade/Fade';
import React, { useRef, type FC, useEffect, useState } from 'react';

import BrandMark from 'branding/BrandMark';
import RemotePlayButton from 'apps/modern/components/AppToolbar/RemotePlayButton';
import ConnectionNote from 'apps/modern/features/player/ConnectionNote';
import SlowLineNote from 'apps/modern/features/player/SlowLineNote';
import SubtitlesPanel from 'apps/modern/features/subtitles/SubtitlesPanel';
import ChatButton from 'apps/modern/features/watchTogether/ChatButton';
import ChatDock from 'apps/modern/features/watchTogether/ChatDock';
import TvChatBubbles from 'apps/modern/features/watchTogether/TvChatBubbles';
import PresenceBar from 'apps/modern/features/watchTogether/PresenceBar';
import FilmReactions from 'apps/modern/features/watchTogether/reactions/FilmReactions';
import WatchTogetherButton from 'apps/modern/features/watchTogether/WatchTogetherButton';
import layoutManager from 'components/layoutManager';
import AppToolbar from 'components/toolbar/AppToolbar';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';
import { EventType } from 'constants/eventType';
import Events, { type Event } from 'utils/events';
import Typography from '@mui/material/Typography';

/**
 * Video player page component that renders mui controls for the top controls and the legacy view for everything else.
 */
const VideoPage: FC = () => {
    const documentRef = useRef<Document>(document);
    const [ isVisible, setIsVisible ] = useState(true);
    const [ videoTitle, setVideoTitle ] = useState<string>('');

    const onShowVideoOsd = (_e: Event, isShowing: boolean) => {
        setIsVisible(isShowing);
    };

    const onTitleChange = (_e: Event, title: string) => {
        setVideoTitle(title);
    };

    useEffect(() => {
        const doc = documentRef.current;

        if (doc) {
            Events.on(doc, EventType.SHOW_VIDEO_OSD, onShowVideoOsd);
            Events.on(doc, EventType.VIDEO_TITLE_CHANGE, onTitleChange);
        }

        return () => {
            if (doc) {
                Events.off(doc, EventType.SHOW_VIDEO_OSD, onShowVideoOsd);
                Events.off(doc, EventType.VIDEO_TITLE_CHANGE, onTitleChange);
            }
        };
    }, []);

    return (
        <>
            <Fade
                in={isVisible}
                easing='fade-out'
            >
                <Box
                    className='skinHeader skinHeader-withBackground skinHeader-blurred osdHeader focuscontainer-x'
                    sx={{
                        // Everything stays on one line; a long title is cut short instead
                        '& .MuiToolbar-root': { flexWrap: 'nowrap' },
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        color: 'white',
                        pointerEvents: 'unset !important'
                    }}
                >
                    <AppToolbar
                        isDrawerAvailable={false}
                        isDrawerOpen={false}
                        // A remote control has a key for that
                        isBackButtonAvailable={!layoutManager.tv}
                        isUserMenuAvailable={false}
                        buttons={
                            <>
                                <WatchTogetherButton />
                                {!layoutManager.tv && <ChatButton />}
                                {!layoutManager.tv && <RemotePlayButton />}
                            </>
                        }
                        className='videoOsd-appBar'
                    >
                        {/* A phone only has room for the title and the buttons */}
                        {!layoutManager.tv && (
                            <Box sx={{ display: { xs: 'none', sm: 'flex' }, mr: 1 }}>
                                <BrandMark size={36} />
                            </Box>
                        )}
                        <Typography noWrap sx={{ flex: '0 1 auto', minWidth: 0 }}>{videoTitle}</Typography>
                    </AppToolbar>
                </Box>
            </Fade>

            <PresenceBar />
            <ConnectionNote />
            <SlowLineNote />
            <FilmReactions />
            <ChatDock />
            {layoutManager.tv && <TvChatBubbles />}
            <SubtitlesPanel />

            <ViewManagerPage
                controller='playback/video/index'
                view='playback/video/index.html'
                type='video-osd'
                isFullscreen
                isNowPlayingBarEnabled={false}
                isThemeMediaSupported
            />
        </>
    );
};

export default VideoPage;
