import ArrowBack from '@mui/icons-material/ArrowBack';
import Close from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { useRequests } from 'apps/modern/features/requests/api';
import { loadSubtitleFits } from 'components/playback/subtitleFits';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import FindSubtitles from './FindSubtitles';
import GetLanguage from './GetLanguage';
import { forgetLanguageJob, getLanguageJob, isLanguageJobRunning, showPickedSubtitles } from './languageJob';
import { subscribeToNewSubtitles } from './newSubtitles';
import { closeSubtitlesDialog, getSubtitlesTarget, subscribeToSubtitlesDialog, type SubtitlesTarget } from './subtitlesDialogStore';
import { turnOnSubtitles } from './turnOnSubtitles';
import type { FoundSubtitle } from './types';
import { getTrackLanguages, splitTracks } from './utils';

/** The languages this film has subtitles in that belong to it. */
const useLanguagesHere = (sourceId: string) => {
    const { __legacyApiClient__: apiClient, user } = useApi();
    const { data, isPending, isError, refetch } = useQuery({
        queryKey: [ 'SubtitlesHere', user?.Id, sourceId ],
        queryFn: async () => {
            const [ item, fits ] = await Promise.all([
                apiClient!.getItem(user!.Id!, sourceId),
                // Nobody has to know whether they fit to see which ones there are
                loadSubtitleFits(sourceId).catch(() => new Map())
            ]);
            const source = item.MediaSources?.find(i => i.Id === sourceId);
            const tracks = (source?.MediaStreams ?? []).filter(i => i.Type === 'Subtitle');
            return getTrackLanguages(splitTracks(tracks, fits, -1).good);
        },
        enabled: !!apiClient && !!user?.Id,
        gcTime: 0
    });

    useEffect(() => subscribeToNewSubtitles(() => {
        void refetch();
    }), [ refetch ]);
    return { here: data, isLoading: isPending, isError };
};

/** The languages this person asked for together with the film. They come by themselves, or are looked for again now and then. */
const useAskedLanguages = (askedId?: string) => {
    const { user } = useApi();
    const { data } = useRequests();
    return useMemo(() => {
        const isIt = (id?: string | null) => !!id && !!askedId && id.replace(/-/g, '') === askedId.replace(/-/g, '');
        return [ ...new Set(data?.Items.filter(i => i.UserId === user?.Id && isIt(i.ItemId)).flatMap(i => i.SubtitleLanguages ?? [])) ];
    }, [ askedId, data, user?.Id ]);
};

const OpenDialog: FC<{ target: SubtitlesTarget }> = ({ target: { sourceId, name, askedId } }) => {
    const asked = useAskedLanguages(askedId);
    const { here, isLoading, isError } = useLanguagesHere(sourceId);
    const [ othersIn, setOthersIn ] = useState<string>();
    const nothing = useMemo<string[]>(() => [], []);

    const onClose = useCallback(() => {
        // What is over has been read, what is running says so itself when it is done
        if (!isLanguageJobRunning(getLanguageJob())) forgetLanguageJob();
        closeSubtitlesDialog();
    }, []);
    const onBack = useCallback(() => setOthersIn(undefined), []);
    useBackToClose(true, onClose);
    useBackToClose(!!othersIn, onBack);

    const onAdded = useCallback(async (index: number, result: FoundSubtitle) => {
        const step = await turnOnSubtitles(sourceId, index);
        showPickedSubtitles({ sourceId, tag: othersIn!, step, isMachineTranslated: result.IsMachineTranslated });
        setOthersIn(undefined);
    }, [ othersIn, sourceId ]);

    return (
        <Dialog
            open
            onClose={onClose}
            fullWidth
            maxWidth='xs'
            aria-labelledby='subtitles-dialog-title'
            // The same height for one language as for all of them
            slotProps={{ paper: { sx: { height: 'calc(100% - 32px)', maxHeight: '42em', m: { xs: 2, sm: 4 }, width: { xs: 'calc(100% - 32px)', sm: '100%' } } } }}
        >
            <Stack direction='row' sx={{ alignItems: 'flex-start', pl: othersIn ? 0.5 : 2, pr: 0.5, py: 1 }}>
                {othersIn && <IconButton color='inherit' onClick={onBack} aria-label={globalize.translate('ButtonBack')} sx={{ width: 44, height: 44 }}><ArrowBack /></IconButton>}
                <Box sx={{ flexGrow: 1, minWidth: 0, pt: 1 }}>
                    <Typography id='subtitles-dialog-title' variant='h2' sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{globalize.translate(othersIn ? 'SubtitlesFind' : 'Subtitles')}</Typography>
                    <Typography variant='body2' sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{name}</Typography>
                </Box>
                <IconButton color='inherit' onClick={onClose} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            <Box sx={{ overflowY: 'auto', overscrollBehavior: 'contain', flexGrow: 1, pb: 1 }}>
                {isLoading && <Box role='status' aria-label={globalize.translate('SubtitlesLanguagesLoading')} sx={{ p: 2 }}><CircularProgress size={24} /></Box>}
                {isError && <Alert severity='info' sx={{ m: 1 }}>{globalize.translate('SubtitlesHereFailed')}</Alert>}
                {!isLoading && !othersIn && <GetLanguage sourceId={sourceId} here={here ?? nothing} asked={here && asked} onChooseOthers={setOthersIn} />}
                {othersIn && <FindSubtitles sourceId={sourceId} language={othersIn} onAdded={onAdded} />}
            </Box>
        </Dialog>
    );
};

/** Subtitles for a film that is not playing. Present on every page. */
const SubtitlesDialog: FC = () => {
    const target = useSyncExternalStore(subscribeToSubtitlesDialog, getSubtitlesTarget);
    return target && <OpenDialog key={target.sourceId} target={target} />;
};

export default SubtitlesDialog;
