import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type ChangeEvent, type FC, useCallback, useState, useSyncExternalStore } from 'react';

import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';
import { download } from 'scripts/fileDownloader';

import { formatSize } from '../requests/quality';

import { FROM_THE_PHONE } from './api';
import { closeDownloadDialog, getDownloadTarget, subscribeToDownloadDialog } from './downloadDialogStore';
import { type EpisodeChoice, getEpisodeChoices } from './episodeChoices';
import { askPhone } from './phone';

const LABELS: Record<EpisodeChoice['key'], string> = { next: 'PhoneTakeNext', unseen: 'PhoneTakeUnseen', all: 'PhoneTakeAll' };

/** The episodes of a season or a series, and what the phone has of them. */
const useEpisodes = (target: BaseItemDto) => {
    const { __legacyApiClient__: apiClient, user } = useApi();
    return useQuery({
        queryKey: [ 'Phone', 'Episodes', user?.Id, target.Id ],
        queryFn: async () => {
            const isSeason = target.Type === 'Season';
            const { Items = [] } = await apiClient!.getEpisodes(isSeason ? target.SeriesId! : target.Id!, {
                ...(isSeason && { seasonId: target.Id }), userId: user!.Id, Fields: 'CanDownload,Path,MediaSources'
            });
            // Specials belong to no evening, and are there on their own page
            const episodes = isSeason ? Items : Items.filter(i => i.ParentIndexNumber !== 0);
            const answer = await askPhone('downloads', { itemIds: episodes.map(i => i.Id!) }).catch(() => ({ taken: [], free: undefined, next: undefined }));
            return { episodes, taken: answer.taken, free: answer.free, next: answer.next };
        },
        ...FROM_THE_PHONE,
        gcTime: 0,
        enabled: !!apiClient && !!user?.Id
    });
};

/** Whether the series goes on by itself. The settings of the app have the same, with a number. */
const GoesOn: FC<{ count: number }> = ({ count }) => {
    const [ isOn, setIsOn ] = useState(count > 0);
    const onChange = useCallback((_: ChangeEvent, value: boolean) => {
        setIsOn(value);
        askPhone('nextEpisodes', { count: value ? Math.max(count, 1) : 0 }).catch((err: unknown) => {
            console.warn('[Phone] the setting was not kept', err);
            setIsOn(!value);
            toast(globalize.translate('SocialFailed'));
        });
    }, [ count ]);
    return (
        <FormControlLabel
            control={<Switch checked={isOn} onChange={onChange} />}
            label={(
                <>
                    {globalize.translate('PhoneTakeGoesOn')}
                    <Typography component='span' variant='body2' sx={{ display: 'block', color: 'text.secondary' }}>{globalize.translate('PhoneTakeGoesOnHelp')}</Typography>
                </>
            )}
            labelPlacement='start'
            sx={{ mt: 2, mx: 0, width: '100%', minHeight: 56, justifyContent: 'space-between', gap: 2 }}
        />
    );
};

const Choices: FC<{ target: BaseItemDto }> = ({ target }) => {
    const { api } = useApi();
    const { data, isError } = useEpisodes(target);
    const [ picked, setPicked ] = useState<string>();
    useBackToClose(true, closeDownloadDialog);

    const choices = data ? getEpisodeChoices(data.episodes, data.taken) : [];
    const choice = choices.find(i => i.key === picked) ?? choices[0];
    const free = data?.free;
    const isTooBig = free !== undefined && !!choice && choice.size > free;

    const onPick = useCallback((_: ChangeEvent, value: string) => setPicked(value), []);
    const onDownload = useCallback(() => {
        if (!choice) return;
        download(choice.episodes.map(item => ({
            url: getLibraryApi(api!).getDownloadUrl({ itemId: item.Id! }),
            item,
            itemId: item.Id,
            serverId: item.ServerId,
            title: item.Name,
            filename: item.Path?.replace(/^.*[\\/]/, '')
        })));
        toast(globalize.translate('PhoneTakeStarted'));
        closeDownloadDialog();
    }, [ api, choice ]);

    const name = target.Type === 'Season' ? `${target.SeriesName}, ${target.Name}` : target.Name;
    return (
        <Dialog open onClose={closeDownloadDialog} fullWidth maxWidth='xs' aria-labelledby='download-dialog-title'>
            <DialogTitle id='download-dialog-title' sx={{ overflowWrap: 'anywhere' }}>{globalize.translate('PhoneTakeAlong', name)}</DialogTitle>
            <DialogContent>
                {isError && <Alert severity='error'>{globalize.translate('SocialFailed')}</Alert>}
                {!data && !isError && <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress /></Box>}
                {data && !choice && <Typography>{globalize.translate(data.taken.length ? 'PhoneTakeNothing' : 'PhoneTakeNone')}</Typography>}
                {choice && (
                    <>
                        <RadioGroup value={choice.key} onChange={onPick} aria-labelledby='download-dialog-title' sx={{ mb: 1.5 }}>
                            {choices.map(({ key, episodes, size }) => (
                                <FormControlLabel
                                    key={key}
                                    value={key}
                                    control={<Radio />}
                                    label={(
                                        <>
                                            {globalize.translate(LABELS[key], episodes.length)}
                                            {size > 0 && <Typography component='span' variant='body2' sx={{ display: 'block', color: 'text.secondary' }}>{formatSize(size)}</Typography>}
                                        </>
                                    )}
                                    sx={{ minHeight: 56 }}
                                />
                            ))}
                        </RadioGroup>
                        {data!.taken.length > 0 && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('PhoneTakeHere', data!.taken.length)}</Typography>}
                        {free !== undefined && !isTooBig && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('PhoneTakeFree', formatSize(free))}</Typography>}
                        <div role='status'>
                            {isTooBig && <Alert severity='warning' sx={{ mt: 1 }}>{globalize.translate('PhoneTakeTooBig', formatSize(free))}</Alert>}
                        </div>
                    </>
                )}
                {data?.next !== undefined && data.episodes.length > 0 && <GoesOn count={data.next} />}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button variant='text' color='inherit' onClick={closeDownloadDialog} sx={{ minHeight: 44 }}>{globalize.translate(choice ? 'ButtonCancel' : 'ButtonClose')}</Button>
                {choice && <Button variant='contained' onClick={onDownload} disabled={isTooBig} sx={{ minHeight: 44 }}>{globalize.translate('Download')}</Button>}
            </DialogActions>
        </Dialog>
    );
};

/** Asks how much of a series or a season comes along on the phone. */
const DownloadDialog: FC = () => {
    const target = useSyncExternalStore(subscribeToDownloadDialog, getDownloadTarget);
    return target && <Choices key={target.Id} target={target} />;
};

export default DownloadDialog;
