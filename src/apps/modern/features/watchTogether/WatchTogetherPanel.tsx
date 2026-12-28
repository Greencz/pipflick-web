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
import React, { type FC, useCallback, useEffect, useState } from 'react';

import BrandMark from 'branding/BrandMark';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';

import { createGroup, useWatchGroups, useWatchPeople } from './api';
import GroupDetails from './GroupDetails';
import PeoplePicker from './PeoplePicker';
import PersonDot from './PersonDot';
import type { WatchGroup, WatchItem } from './types';
import { useWatchTogether } from './useWatchTogether';
import { getGroupName, getWatchingNames, listNames } from './utils';
import { watchTogether } from './watchTogether';

const describe = (group: WatchGroup, userId?: string) => {
    if (!group.ItemName) return '';
    const watching = getWatchingNames(group, userId);
    if (group.IsLive && watching.length) {
        return globalize.translate(watching.length > 1 ? 'WatchTogetherAreWatching' : 'WatchTogetherIsWatching', listNames(watching), group.ItemName);
    }
    return globalize.translate('WatchTogetherStoppedAt', group.ItemName, datetime.getDisplayRunningTime(group.PositionTicks));
};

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
    const isOthersLive = group.IsLive && getWatchingNames(group, user?.Id).length > 0;

    let action = 'WatchTogetherContinue';
    if (item) action = 'WatchTogetherStart';
    else if (isOthersLive) action = 'WatchTogetherJoin';

    return (
        <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center', py: 1.25 }}>
            <Stack direction='row' sx={{ '& > * + *': { ml: '-10px' } }}>
                {group.Members.filter(member => member.UserId !== user?.Id).slice(0, 3).map(member => (
                    <PersonDot key={member.UserId} name={member.Name} color={member.Color} />
                ))}
            </Stack>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: 700 }}>{getGroupName(group, user?.Id)}</Typography>
                <Typography variant='body2' sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{describe(group, user?.Id)}</Typography>
            </Box>
            {(item || group.ItemId) && (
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

/** Everything about watching together: pick people, start, and look after a group. */
const WatchTogetherPanel: FC = () => {
    const { api, user } = useApi();
    const { isPanelOpen, item, connectedId } = useWatchTogether();
    const { data: groups = [] } = useWatchGroups();
    const { data: people = [] } = useWatchPeople(isPanelOpen);
    const isSmallScreen = useMediaQuery((t: Theme) => t.breakpoints.down('sm'));

    const [ detailsId, setDetailsId ] = useState<string>();
    const [ selected, setSelected ] = useState<string[]>([]);
    const [ isBusy, setIsBusy ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    useEffect(() => {
        if (!isPanelOpen) return;
        setDetailsId(connectedId && !item ? connectedId : undefined);
        setSelected([]);
        setHasFailed(false);
        // Only where to start, connecting later must not switch the page
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ isPanelOpen ]);

    // A group everybody else left is only worth showing while it plays
    const joined = groups.filter(group => group.IsJoined && (group.Members.length > 1 || group.Id === connectedId || group.Id === detailsId));
    const details = joined.find(group => group.Id === detailsId);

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

    const onCreate = useCallback(() => {
        void run(async () => {
            const group = await createGroup(api!, selected);
            if (item) {
                await watchTogether.connect(group.Id, item);
                watchTogether.closePanel();
            } else {
                setSelected([]);
                setDetailsId(group.Id);
            }
        });
    }, [ api, item, run, selected ]);

    const onBack = useCallback(() => setDetailsId(undefined), []);
    const onError = useCallback(() => setHasFailed(true), []);

    let title = globalize.translate('WatchTogether');
    if (details) title = getGroupName(details, user?.Id);
    else if (item) title = globalize.translate('WatchTogetherItem', item.name);

    return (
        <Dialog
            open={isPanelOpen}
            onClose={watchTogether.closePanel}
            fullWidth
            maxWidth='xs'
            fullScreen={isSmallScreen}
            aria-labelledby='watch-together-title'
            sx={{ zIndex: 1300 }}
        >
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center', pl: details ? 1 : 3, pr: 1, pt: 1.5 }}>
                {details && (
                    <IconButton onClick={onBack} aria-label={globalize.translate('ButtonBack')} sx={{ width: 44, height: 44 }}><ArrowBack /></IconButton>
                )}
                <Typography id='watch-together-title' variant='h2' sx={{ flexGrow: 1, fontSize: '1.35rem', fontWeight: 700, overflowWrap: 'anywhere' }}>{title}</Typography>
                <IconButton onClick={watchTogether.closePanel} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            <DialogContent>
                {hasFailed && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('WatchTogetherFailed')}</Alert>}

                {details ? (
                    <GroupDetails key={details.Id} group={details} onLeft={onBack} onError={onError} />
                ) : (
                    <Stack spacing={3}>
                        {!joined.length && <Box sx={{ alignSelf: 'center' }}><BrandMark kind='together' size={140} /></Box>}
                        {joined.length > 0 && (
                            <Box>
                                <Typography variant='h3' sx={{ fontSize: '1rem', color: 'text.secondary' }}>{globalize.translate('WatchTogetherYourGroups')}</Typography>
                                {joined.map(group => (
                                    <GroupRow key={group.Id} group={group} item={item} isBusy={isBusy} onStart={onStart} onDetails={setDetailsId} />
                                ))}
                            </Box>
                        )}
                        <Box>
                            <Typography variant='h3' sx={{ mb: 1, fontSize: '1rem', color: 'text.secondary' }}>
                                {globalize.translate(joined.length ? 'WatchTogetherNewPeople' : 'WatchTogetherWho')}
                            </Typography>
                            <PeoplePicker people={people} selected={selected} onChange={setSelected} />
                        </Box>
                        <Button variant='contained' size='large' disabled={isBusy || !selected.length} onClick={onCreate} sx={{ minHeight: 52 }}>
                            {globalize.translate(item ? 'WatchTogetherStart' : 'WatchTogetherMakeGroup')}
                        </Button>
                    </Stack>
                )}
            </DialogContent>
        </Dialog>
    );
};

export default WatchTogetherPanel;
