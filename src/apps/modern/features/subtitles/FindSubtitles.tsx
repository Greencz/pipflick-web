import Download from '@mui/icons-material/Download';
import Refresh from '@mui/icons-material/Refresh';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { downloadSubtitles, searchSubtitles } from './api';
import { getLanguageName, sortResults } from './languages';
import type { FoundSubtitle, SubtitleSearch } from './types';
import { getLanguages } from './utils';

const SEARCH_PROBLEMS = {
    NotConnected: 'SubtitlesNotConnected',
    NotKnown: 'SubtitlesNotKnown',
    NoLanguages: 'SubtitlesNoLanguages',
    UnknownLanguage: 'SubtitlesUnknownLanguage',
    Failed: 'SubtitlesSearchFailed'
} as const;

const DOWNLOAD_PROBLEMS = {
    Expired: 'SubtitlesExpired',
    Failed: 'SubtitlesDownloadFailed',
    NotVisible: 'SubtitlesNotVisible'
} as const;

interface ResultProps {
    result: FoundSubtitle
    isLoading: boolean
    isDisabled: boolean
    onPick: (id: string) => void
}

const Result: FC<ResultProps> = ({ result, isLoading, isDisabled, onPick }) => {
    const onClick = useCallback(() => onPick(result.Id), [ onPick, result.Id ]);
    const details = [
        globalize.translate('SubtitlesMatch', `${result.Score}`),
        result.IsMachineTranslated && globalize.translate('SubtitlesMachine'),
        result.IsForced && globalize.translate('SubtitlesForced'),
        result.IsHearingImpaired && globalize.translate('SubtitlesHearingImpaired'),
        result.Provider
    ].filter(Boolean).join(' · ');

    return (
        <ListItemButton onClick={onClick} disabled={isDisabled} sx={{ minHeight: 56, borderRadius: 1, gap: 1.5 }}>
            <ListItemText
                primary={result.Name || globalize.translate('SubtitlesNoName')}
                secondary={details}
                slotProps={{ primary: { sx: { overflowWrap: 'anywhere', fontSize: '0.95rem' } } }}
            />
            {isLoading ? <CircularProgress size={22} /> : <Download fontSize='small' />}
        </ListItemButton>
    );
};

interface FindSubtitlesProps {
    sourceId: string
    /** Only these, instead of all the languages the server looks for anyway. */
    language?: string
    onAdded: (index: number, result: FoundSubtitle) => Promise<unknown>
}

/** Looks for subtitles on the internet and adds the chosen ones to the film. */
const FindSubtitles: FC<FindSubtitlesProps> = ({ sourceId, language: wantedLanguage, onAdded }) => {
    const { api, user } = useApi();
    const [ search, setSearch ] = useState<SubtitleSearch>();
    const [ attempt, setAttempt ] = useState(0);
    const [ language, setLanguage ] = useState<string>();
    const [ loadingId, setLoadingId ] = useState<string>();
    const [ problem, setProblem ] = useState<string>();

    useEffect(() => {
        if (!api) return;
        let isCurrent = true;
        setSearch(undefined);
        searchSubtitles(api, sourceId, attempt > 0, () => isCurrent, wantedLanguage).catch((err: unknown): SubtitleSearch => {
            console.error('[FindSubtitles] search failed', err);
            return { State: 'Failed', Results: [] };
        }).then(result => {
            if (isCurrent) setSearch(result);
        }).catch(() => { /* cannot happen */ });
        return () => {
            isCurrent = false;
        };
    }, [ api, attempt, sourceId, wantedLanguage ]);

    const onRetry = useCallback(() => {
        setProblem(undefined);
        setAttempt(i => i + 1);
    }, []);

    const onPick = useCallback(async (id: string) => {
        const picked = search?.Results.find(i => i.Id === id);
        if (!api || !picked) return;
        setLoadingId(id);
        setProblem(undefined);
        try {
            const result = await downloadSubtitles(api, sourceId, id);
            if (result.State === 'Done' && result.Index != null) {
                await onAdded(result.Index, picked);
            } else {
                setProblem(globalize.translate(DOWNLOAD_PROBLEMS[result.State as keyof typeof DOWNLOAD_PROBLEMS] || 'SubtitlesDownloadFailed'));
            }
        } catch (err) {
            console.error('[FindSubtitles] download failed', err);
            setProblem(globalize.translate('SubtitlesDownloadFailed'));
        } finally {
            setLoadingId(undefined);
        }
    }, [ api, onAdded, search, sourceId ]);
    const onPickResult = useCallback((id: string) => {
        void onPick(id);
    }, [ onPick ]);

    if (!search) {
        return (
            <Stack direction='row' spacing={2} role='status' sx={{ alignItems: 'center', p: 2 }}>
                <CircularProgress size={24} />
                <Box>
                    <Typography>{globalize.translate('SubtitlesSearching')}</Typography>
                    <Typography variant='body2' color='textSecondary'>{globalize.translate('SubtitlesSearchingHint')}</Typography>
                </Box>
            </Stack>
        );
    }

    const retry = (
        <Button variant='text' color='inherit' size='small' startIcon={<Refresh />} onClick={onRetry} sx={{ minHeight: 44 }}>
            {globalize.translate('SubtitlesSearchAgain')}
        </Button>
    );

    if (search.State !== 'Done') {
        const text = SEARCH_PROBLEMS[search.State as keyof typeof SEARCH_PROBLEMS] || 'SubtitlesSearchFailed';
        const isAdmin = !!user?.Policy?.IsAdministrator;
        return (
            <Alert severity='info' sx={{ m: 1 }}>
                {globalize.translate(text)}
                {search.State === 'NotConnected' && ` ${globalize.translate(isAdmin ? 'SubtitlesConnectHint' : 'SubtitlesAskOwner')}`}
                {search.State !== 'NotConnected' && <Box>{retry}</Box>}
            </Alert>
        );
    }

    if (!search.Results.length) {
        return <Alert severity='info' sx={{ m: 1 }}>{globalize.translate('SubtitlesNothingFound')}<Box>{retry}</Box></Alert>;
    }

    const locale = globalize.getCurrentLocale() || 'en';
    const languages = getLanguages(search.Results, [ locale.slice(0, 2) ]);
    const shownLanguage = language && languages.includes(language) ? language : languages[0];

    return (
        <Box>
            {problem && <Alert severity='warning' sx={{ mx: 1, mb: 1 }}>{problem}</Alert>}
            {languages.length > 1 && (
                <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 1, px: 2, pb: 1 }}>
                    {languages.map(i => (
                        <Chip
                            key={i}
                            label={getLanguageName(i, locale)}
                            color={i === shownLanguage ? 'primary' : 'default'}
                            // eslint-disable-next-line react/jsx-no-bind
                            onClick={() => setLanguage(i)}
                            aria-pressed={i === shownLanguage}
                            sx={{ height: 40, borderRadius: 20 }}
                        />
                    ))}
                </Stack>
            )}
            {languages.length === 1 && (
                <Typography variant='body2' color='textSecondary' sx={{ px: 2 }}>{getLanguageName(shownLanguage, locale)}</Typography>
            )}
            <List dense sx={{ px: 0.5 }}>
                {sortResults(search.Results.filter(i => i.Language === shownLanguage)).map(i => (
                    <Result key={i.Id} result={i} isLoading={i.Id === loadingId} isDisabled={!!loadingId} onPick={onPickResult} />
                ))}
            </List>
            <Box sx={{ px: 1 }}>{retry}</Box>
        </Box>
    );
};

export default FindSubtitles;
