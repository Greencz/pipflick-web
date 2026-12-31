import ArrowDownward from '@mui/icons-material/ArrowDownward';
import Close from '@mui/icons-material/Close';
import FlareOutlined from '@mui/icons-material/FlareOutlined';
import Send from '@mui/icons-material/Send';
import VerticalSplit from '@mui/icons-material/VerticalSplit';
import HorizontalSplit from '@mui/icons-material/HorizontalSplit';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type KeyboardEvent, type MouseEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

import layoutManager from 'components/layoutManager';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';
import { focusAtEnd } from 'scripts/letterKeys';

import { PHONE_TEXT_EVENT } from '../tv/write/phoneText';

import { loadOlderMessages, MESSAGES_PAGE, sendMessage, useWatchMessages } from './api';
import { getChat, getDraft, keepDraft, setCanGlow, setChatPlace, subscribeToChat } from './chat';
import type { WatchGroup, WatchMessage } from './types';
import { getMemberColor } from './utils';

/** The number of a key that the keyboard on the screen, or one for Japanese or Chinese, uses for itself. */
const TAKEN_BY_KEYBOARD = 229;
/** Close enough to the end to follow new messages. */
const AT_END = 60;
const SAME_AUTHOR_MS = 3 * 60 * 1000;

const Message: FC<{ message: WatchMessage, color?: string, hasName: boolean }> = ({ message, color, hasName }) => (
    <Box sx={{ mt: hasName ? 1.25 : 0.25, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', lineHeight: 1.4 }} title={datetime.toLocaleTimeString(new Date(message.DateCreated))}>
        {hasName && <Box component='span' sx={{ display: 'block', color, fontWeight: 700, fontSize: '0.9em' }}>{message.Name}</Box>}
        {message.Text}
    </Box>
);

/** The keyboard of the phone stays, and so does the place to type. */
const keepFocus = (e: MouseEvent) => e.preventDefault();

interface ChatPanelProps {
    group: WatchGroup
    /** Whether the chat can be both below and beside the film. */
    canMove: boolean
    /** Between the title and the messages. */
    notices?: ReactNode
}

const ChatPanel: FC<ChatPanelProps> = ({ group, canMove, notices }) => {
    const { api } = useApi();
    const { place, canGlow, isWriting } = useSyncExternalStore(subscribeToChat, getChat);
    const { data: messages = [] } = useWatchMessages(group.Id);
    // The next film of the group has a page of its own, and nothing half written may be lost on the way
    const [ text, setDraft ] = useState(() => getDraft(group.Id));
    const setText = useCallback((value: string) => {
        keepDraft(group.Id, value);
        setDraft(value);
    }, [ group.Id ]);
    const [ isSending, setIsSending ] = useState(false);
    const [ hasReachedStart, setHasReachedStart ] = useState(false);
    const [ isAtEnd, setIsAtEnd ] = useState(true);
    const list = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    const lastId = messages[messages.length - 1]?.Id;

    const scrollToEnd = useCallback(() => {
        if (list.current) list.current.scrollTop = list.current.scrollHeight;
    }, []);

    // Follow the conversation, but never pull somebody away who reads something older
    useLayoutEffect(() => {
        if (isAtEnd) scrollToEnd();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ lastId, scrollToEnd ]);

    useEffect(() => {
        if (isWriting && input.current) focusAtEnd(input.current);
    }, [ isWriting ]);

    // The keyboard of a phone and moving the chat change its height
    useEffect(() => {
        const element = list.current;
        if (!element || !isAtEnd || !('ResizeObserver' in window)) return;
        // eslint-disable-next-line compat/compat -- checked above
        const observer = new ResizeObserver(scrollToEnd);
        observer.observe(element);
        return () => observer.disconnect();
    }, [ isAtEnd, scrollToEnd ]);

    const onScroll = useCallback(() => {
        const element = list.current;
        if (element) setIsAtEnd(element.scrollHeight - element.scrollTop - element.clientHeight < AT_END);
    }, []);

    const onOlder = useCallback(() => {
        const element = list.current;
        if (!api || !messages.length || !element) return;
        const fromEnd = element.scrollHeight - element.scrollTop;
        loadOlderMessages(api, group.Id, messages[0].Id).then(hasMore => {
            setHasReachedStart(!hasMore);
            requestAnimationFrame(() => {
                element.scrollTop = element.scrollHeight - fromEnd;
            });
        }).catch(err => {
            console.error('[WatchTogether] could not load older messages', err);
        });
    }, [ api, group.Id, messages ]);

    const onSend = useCallback(() => {
        const trimmed = text.trim();
        if (!api || !trimmed || isSending) return;
        const hadFocus = !!document.activeElement?.closest('.chatDock');
        setIsSending(true);
        setIsAtEnd(true);
        sendMessage(api, group.Id, trimmed)
            .then(() => setText(''))
            .catch(err => {
                console.error('[WatchTogether] could not send', err);
                toast(globalize.translate('WatchTogetherFailed'));
            })
            .finally(() => {
                setIsSending(false);
                // The button is off without a text, and would leave the next keys to the film
                if (hadFocus) input.current?.focus({ preventScroll: true });
            });
    }, [ api, group.Id, isSending, setText, text ]);

    const onTextChange = useCallback((e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(e.target.value), [ setText ]);
    const onKeyDown = useCallback((e: KeyboardEvent) => {
        // The keyboard of a TV sends in the middle of a word. Whoever chooses a Japanese word with Enter has the other number
        if (e.key === 'Enter' && !e.shiftKey && e.keyCode !== TAKEN_BY_KEYBOARD) {
            e.preventDefault();
            onSend();
        }
    }, [ onSend ]);
    // Written on the phone for the TV, where nobody wants to look for the button too
    useEffect(() => {
        const element = input.current;
        element?.addEventListener(PHONE_TEXT_EVENT, onSend);
        return () => element?.removeEventListener(PHONE_TEXT_EVENT, onSend);
    }, [ onSend ]);
    const onClose = useCallback(() => setChatPlace('closed'), []);
    const onMove = useCallback(() => setChatPlace(place === 'side' ? 'bottom' : 'side'), [ place ]);
    const onGlowClick = useCallback(() => setCanGlow(!canGlow), [ canGlow ]);

    const moveLabel = globalize.translate(place === 'side' ? 'WatchTogetherChatToBottom' : 'WatchTogetherChatToSide');
    const colors = new Map(group.Members.map(member => [ member.UserId, getMemberColor(member.Color) ]));

    return (
        <>
            <Stack direction='row' data-chat-handle sx={{ alignItems: 'center', pl: 2, pr: 0.5, minHeight: 48, touchAction: 'none' }}>
                <Typography variant='h2' sx={{ flexGrow: 1, fontSize: '1.05rem', fontWeight: 700 }}>{globalize.translate('WatchTogetherChat')}</Typography>
                {!layoutManager.tv && <Tooltip title={globalize.translate('WatchTogetherChatGlow')}>
                    <IconButton
                        onClick={onGlowClick}
                        aria-pressed={canGlow}
                        aria-label={globalize.translate('WatchTogetherChatGlow')}
                        sx={{ width: 44, height: 44, color: canGlow ? 'primary.main' : 'rgba(255, 255, 255, 0.45)' }}
                    >
                        <FlareOutlined />
                    </IconButton>
                </Tooltip>}
                {canMove && (
                    <Tooltip title={moveLabel}>
                        <IconButton color='inherit' onClick={onMove} aria-label={moveLabel} sx={{ width: 44, height: 44 }}>
                            {place === 'side' ? <HorizontalSplit /> : <VerticalSplit />}
                        </IconButton>
                    </Tooltip>
                )}
                <IconButton color='inherit' onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>

            {notices}
            <Box sx={{ position: 'relative', flexGrow: 1, minHeight: 0 }}>
                <Box ref={list} onScroll={onScroll} role='log' sx={{ height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', px: 2, pb: 1 }}>
                    {messages.length >= MESSAGES_PAGE && !hasReachedStart && (
                        <Button size='small' color='inherit' onClick={onOlder} sx={{ display: 'block', mx: 'auto' }}>{globalize.translate('WatchTogetherChatOlder')}</Button>
                    )}
                    {!messages.length && <Typography sx={{ mt: 2, color: 'text.secondary' }}>{globalize.translate('WatchTogetherChatEmpty')}</Typography>}
                    {messages.map((message, i) => {
                        const before = messages[i - 1];
                        const isSameAuthor = before?.UserId === message.UserId
                            && Date.parse(message.DateCreated) - Date.parse(before.DateCreated) < SAME_AUTHOR_MS;
                        return <Message key={message.Id} message={message} color={colors.get(message.UserId)} hasName={!isSameAuthor} />;
                    })}
                </Box>
                {!isAtEnd && (
                    <Button
                        size='small'
                        variant='contained'
                        startIcon={<ArrowDownward />}
                        onClick={scrollToEnd}
                        sx={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', borderRadius: 5, whiteSpace: 'nowrap' }}
                    >
                        {globalize.translate('WatchTogetherChatNew')}
                    </Button>
                )}
            </Box>

            {layoutManager.tv && <div data-write-help />}
            <Stack direction='row' spacing={0.5} sx={{ alignItems: 'flex-end', p: 1, pb: 'calc(8px + env(safe-area-inset-bottom))' }}>
                <InputBase
                    inputRef={input}
                    multiline
                    maxRows={4}
                    value={text}
                    onChange={onTextChange}
                    onKeyDown={onKeyDown}
                    placeholder={globalize.translate('WatchTogetherChatPlaceholder')}
                    inputProps={{ 'aria-label': globalize.translate('WatchTogetherChatPlaceholder'), maxLength: 2000, enterKeyHint: 'send', 'data-takes-letters': true }}
                    // Less than 16 pixels make iPhones zoom in
                    sx={{ flexGrow: 1, minHeight: 44, px: 1.75, py: 0.75, borderRadius: 3, bgcolor: 'rgba(255, 255, 255, 0.09)', fontSize: 16 }}
                />
                <IconButton color='primary' onMouseDown={keepFocus} onClick={onSend} disabled={!text.trim() || isSending} aria-label={globalize.translate('WatchTogetherChatSend')} sx={{ width: 44, height: 44 }}>
                    <Send />
                </IconButton>
            </Stack>
        </>
    );
};

export default ChatPanel;
