import React, { type CSSProperties, type FC, type KeyboardEvent, type ReactNode, useEffect, useState, useSyncExternalStore } from 'react';

import layoutManager from 'components/layoutManager';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';

import { useWatchGroups } from './api';
import { getChat, pullChat, setChatPlace, setChatUser, subscribeToChat } from './chat';
import ChatPanel from './ChatPanel';
import { getChatHeight, getChatWidth, hasRoomForSide, isSideOnly, shouldStayOpen } from './chatPull';
import { useWatchTogether } from './useWatchTogether';

import './chat.scss';

/** After this long without a turn of the wheel, the movement is over. */
const WHEEL_END = 140;
/** How far a finger moves before it means scrolling and not tapping. */
const TOUCH_START = 12;

const useWindowSize = () => {
    const [ size, setSize ] = useState({ width: window.innerWidth, height: window.innerHeight });
    useEffect(() => {
        const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);
    return size;
};

const isIn = (target: EventTarget | null, selector: string) => target instanceof Element && !!target.closest(selector);

/** Places where a finger or the wheel does something else. */
const hasOwnScroll = (target: EventTarget | null) => (
    isIn(target, '.dialogContainer, .MuiDialog-root, .MuiPopover-root, .MuiSlider-root, .subtitlesPanel, .linkPage-aside, input, .upNextContainer')
    || (isIn(target, '.chatDock') && !isIn(target, '[data-chat-handle]'))
);

const closeChat = () => setChatPlace('closed');

const isTouchScreen = () => window.matchMedia('(pointer: coarse)').matches;

/** Escape gives Space and the arrows back to the film, the chat stays. */
const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

/** Moves the chat in and out from below, with the wheel or a finger. */
const usePull = (isEnabled: boolean, height: number, sideOnly: boolean) => {
    useEffect(() => {
        if (!isEnabled) return;
        const openPlace = sideOnly ? 'side' : 'bottom';
        let wheelTimer: ReturnType<typeof setTimeout> | undefined;
        let touch: { x: number, y: number, from: number, isPulling: boolean } | undefined;

        const getPulled = () => getChat().pulled ?? (getChat().place === 'closed' ? 0 : 1);
        const finish = () => {
            const { place, pulled } = getChat();
            if (pulled !== null) setChatPlace(shouldStayOpen(place !== 'closed', pulled) ? openPlace : 'closed');
        };

        const onWheel = (e: WheelEvent) => {
            if (isIn(e.target, '.dialogContainer, .MuiDialog-root, .subtitlesPanel')) return;
            // The player would change the volume
            e.stopPropagation();
            if (hasOwnScroll(e.target) || e.ctrlKey || (getChat().place === 'side' && !sideOnly)) return;
            const pixels = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 30;
            pullChat(getPulled() + pixels / height);
            clearTimeout(wheelTimer);
            wheelTimer = setTimeout(finish, WHEEL_END);
        };

        const onTouchStart = (e: TouchEvent) => {
            touch = undefined;
            if (e.touches.length !== 1 || hasOwnScroll(e.target) || (getChat().place === 'side' && !sideOnly)) return;
            touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, from: getPulled(), isPulling: false };
        };
        const onTouchMove = (e: TouchEvent) => {
            if (!touch) return;
            const up = touch.y - e.touches[0].clientY;
            const aside = Math.abs(touch.x - e.touches[0].clientX);
            if (!touch.isPulling) {
                if (Math.max(Math.abs(up), aside) < TOUCH_START) return;
                if (aside > Math.abs(up)) {
                    touch = undefined;
                    return;
                }
                touch.isPulling = true;
            }
            pullChat(touch.from + up / height);
        };
        const onTouchEnd = () => {
            if (touch?.isPulling) finish();
            touch = undefined;
        };

        window.addEventListener('wheel', onWheel, { capture: true, passive: true });
        window.addEventListener('touchstart', onTouchStart, { passive: true });
        window.addEventListener('touchmove', onTouchMove, { passive: true });
        window.addEventListener('touchend', onTouchEnd);
        window.addEventListener('touchcancel', onTouchEnd);
        return () => {
            clearTimeout(wheelTimer);
            window.removeEventListener('wheel', onWheel, { capture: true });
            window.removeEventListener('touchstart', onTouchStart);
            window.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('touchend', onTouchEnd);
            window.removeEventListener('touchcancel', onTouchEnd);
        };
    }, [ height, isEnabled, sideOnly ]);
};

interface ChatDockProps {
    /** Pixels that have to stay free above it. */
    reserved?: number
    /** What else has to be seen while it is open. */
    notices?: ReactNode
}

const MIN_HEIGHT = 200;

/** The chat of the group in the player: below the film after scrolling down, or as a window beside it. */
const ChatDock: FC<ChatDockProps> = ({ reserved = 0, notices }) => {
    const { user } = useApi();
    const { connectedId } = useWatchTogether();
    const { data: groups } = useWatchGroups();
    const { place, pulled, glow } = useSyncExternalStore(subscribeToChat, getChat);
    const { width, height: windowHeight } = useWindowSize();

    const group = groups?.find(i => i.Id === connectedId);
    const isEnabled = !!group;
    const sideOnly = isSideOnly(width, windowHeight);
    const isSide = sideOnly || (place === 'side' && hasRoomForSide(width, windowHeight));
    const height = Math.min(getChatHeight(width, windowHeight), Math.max(windowHeight - reserved, MIN_HEIGHT));
    const sideWidth = getChatWidth(width);
    const share = pulled ?? (place === 'closed' ? 0 : 1);
    const isShown = isEnabled && share > 0;

    usePull(isEnabled, height, sideOnly);
    // Beside the film on a computer it is a part of the page, on a phone it lies over it. On a TV, Back is how to close anything
    const isOver = layoutManager.tv || sideOnly || !hasRoomForSide(width, windowHeight) || isTouchScreen();
    useBackToClose(isEnabled && isOver && place !== 'closed', closeChat);

    useEffect(() => {
        setChatUser(user?.Id);
    }, [ user?.Id ]);

    useEffect(() => {
        const { style, classList } = document.documentElement;
        classList.toggle('chat-settling', pulled === null);
        style.setProperty('--chat-bottom', isShown && !isSide ? `${Math.round(height * share)}px` : '0px');
        style.setProperty('--chat-side', isShown && isSide ? `${Math.round(sideWidth * share)}px` : '0px');
    }, [ height, isShown, isSide, pulled, share, sideWidth ]);

    useEffect(() => () => {
        const { style, classList } = document.documentElement;
        classList.remove('chat-settling');
        style.removeProperty('--chat-bottom');
        style.removeProperty('--chat-side');
    }, []);

    if (!group) return null;

    const hidden = `${(1 - share) * 100}%`;
    const style: CSSProperties = isSide ?
        { width: sideWidth, transform: `translateX(${hidden})` } :
        { height, transform: `translateY(${hidden})` };

    return (
        <>
            {glow > 0 && !isShown && <div key={glow} className='chatGlow' aria-hidden />}
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- only Escape, to give the keys back to the film */}
            <section
                data-own-keys
                data-own-letters={isShown || undefined}
                tabIndex={-1}
                onKeyDown={onKeyDown}
                className={`chatDock ${isSide ? 'chatDock-side' : 'chatDock-bottom'}`}
                style={{ ...style, visibility: isShown ? 'visible' : 'hidden' }}
            >
                {isShown && <ChatPanel group={group} canMove={hasRoomForSide(width, windowHeight) && !sideOnly && !layoutManager.tv} notices={notices} />}
            </section>
        </>
    );
};

export default ChatDock;
