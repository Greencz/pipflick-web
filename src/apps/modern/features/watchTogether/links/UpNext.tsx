import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import Close from '@mui/icons-material/Close';
import PlayArrow from '@mui/icons-material/PlayArrow';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { findEpisode } from '../nextEpisode';
import type { WatchGroup } from '../types';
import { watchTogether } from '../watchTogether';
import { getSyncPlayManager, type QueuedItem, useSharedQueue } from './hooks';
import WatchLinkForm from './WatchLinkForm';

/** A series puts all of its episodes into the queue. */
const MAX_SHOWN = 30;
const BUTTON = { width: 44, height: 44 };

const getName = (item: QueuedItem) => (item.SeriesName ? `${item.SeriesName}: ${item.Name}` : item.Name);

interface RowProps {
    item: QueuedItem
    index: number
    isCurrent: boolean
    isFirst: boolean
    isLast: boolean
    addedBy?: string
}

const Row: FC<RowProps> = ({ item, index, isCurrent, isFirst, isLast, addedBy }) => {
    const id = item.PlaylistItemId!;
    const onPlay = useCallback(() => getSyncPlayManager()?.getController().setCurrentPlaylistItem(id), [ id ]);
    const onRemove = useCallback(() => getSyncPlayManager()?.getController().removeFromPlaylist([ id ]), [ id ]);
    const onUp = useCallback(() => getSyncPlayManager()?.getController().movePlaylistItem(id, index - 1), [ id, index ]);
    const onDown = useCallback(() => getSyncPlayManager()?.getController().movePlaylistItem(id, index + 1), [ id, index ]);
    const name = getName(item) || globalize.translate('WatchLinkUnknown');

    return (
        <Box component='li' sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', py: 1, borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <Box sx={{ flex: '1 1 150px', minWidth: 0 }}>
                <Typography sx={{ fontWeight: isCurrent ? 700 : 400, overflowWrap: 'anywhere' }}>{name}</Typography>
                <Typography variant='body2' sx={{ color: 'text.secondary' }}>
                    {isCurrent && `${globalize.translate('WatchLinkNow')}${addedBy ? ' · ' : ''}`}
                    {addedBy && globalize.translate('WatchLinkAddedBy', addedBy)}
                </Typography>
            </Box>
            {!isCurrent && (
                <Stack direction='row' sx={{ ml: 'auto' }}>
                    <IconButton onClick={onPlay} aria-label={globalize.translate('WatchLinkPlayNow', name)} title={globalize.translate('WatchLinkPlayNow', name)} sx={BUTTON}><PlayArrow /></IconButton>
                    <IconButton onClick={onUp} disabled={isFirst} aria-label={globalize.translate('WatchLinkEarlier', name)} title={globalize.translate('WatchLinkEarlier', name)} sx={BUTTON}><ArrowUpward /></IconButton>
                    <IconButton onClick={onDown} disabled={isLast} aria-label={globalize.translate('WatchLinkLater', name)} title={globalize.translate('WatchLinkLater', name)} sx={BUTTON}><ArrowDownward /></IconButton>
                    <IconButton onClick={onRemove} aria-label={globalize.translate('WatchLinkRemove', name)} title={globalize.translate('WatchLinkRemove', name)} sx={BUTTON}><Close /></IconButton>
                </Stack>
            )}
        </Box>
    );
};

/** What the group watches next. Everybody in it may add, move and remove. */
const UpNext: FC<{ group: WatchGroup }> = ({ group }) => {
    const { api, user } = useApi();
    const { items, current } = useSharedQueue();
    const first = Math.max(current, 0);
    const shown = items.slice(first, first + MAX_SHOWN);

    const onLink = useCallback((link: Parameters<typeof watchTogether.chooseLink>[0]) => watchTogether.addToQueue({ link }), []);
    const onFilm = useCallback(async (item: BaseItemDto) => {
        const { Id: id } = item.Type === 'Series' ?
            await findEpisode(api!, user!.Id!, { seriesId: item.Id! }, items.map(i => i.Id ?? '')) :
            item;
        await watchTogether.addToQueue({ id: id! });
    }, [ api, items, user ]);

    return (
        <Stack spacing={2} data-watch-together='queue'>
            <Typography variant='h3' sx={{ fontSize: '1.1rem' }}>{globalize.translate('WatchLinkUpNext')}</Typography>
            <WatchLinkForm onLink={onLink} onFilm={onFilm} />
            <Box component='ul' sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {shown.map((item, i) => (
                    <Row
                        key={item.PlaylistItemId}
                        item={item}
                        index={first + i}
                        isCurrent={first + i === current}
                        isFirst={first + i === current + 1}
                        isLast={first + i === items.length - 1}
                        addedBy={group.Members.find(member => member.UserId === item.AddedBy)?.Name}
                    />
                ))}
            </Box>
            {items.length > first + MAX_SHOWN && (
                <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('WatchLinkMore', items.length - first - MAX_SHOWN)}</Typography>
            )}
            {shown.length < 2 && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('WatchLinkNothingNext')}</Typography>}
        </Stack>
    );
};

export default UpNext;
