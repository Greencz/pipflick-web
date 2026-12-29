import Refresh from '@mui/icons-material/Refresh';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useRef, useSyncExternalStore } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useSubtitleLanguages } from './api';
import {
    forgetLanguageJob, getJobText, getLanguageJob, isLanguageJobRunning, type LanguageJob, startLanguageJob, subscribeToLanguageJob, watchLanguageJob
} from './languageJob';
import LanguagePicker from './LanguagePicker';
import { getLanguageName } from './languages';
import { describeProblem } from './problems';

/** Whether there is a mouse, so probably also a real keyboard. */
const hasMouse = () => window.matchMedia('(pointer: fine)').matches;

interface JobStatusProps {
    job: LanguageJob
    isInPlayer: boolean
    onAgain: () => void
    onChooseOthers: (tag: string) => void
}

/** How far it is, and what can be done next. */
const JobStatus: FC<JobStatusProps> = ({ job, isInPlayer, onAgain, onChooseOthers }) => {
    const { step, tag, problem: reason, isMachineTranslated } = job;
    const { user } = useApi();
    const problem = reason && describeProblem(reason, user?.Policy?.IsAdministrator);
    const root = useRef<HTMLDivElement>(null);
    const onOthers = useCallback(() => onChooseOthers(tag), [ onChooseOthers, tag ]);

    useEffect(watchLanguageJob, []);
    // What was pressed is gone, and the keys would go to the film
    useEffect(() => {
        const active = document.activeElement;
        if (!active || active === document.body) root.current?.focus({ preventScroll: true });
    }, [ step ]);

    const isRunning = isLanguageJobRunning(job);
    const isDone = step === 'On' || step === 'Ready';
    const button = { minHeight: 44, textTransform: 'none' } as const;

    return (
        <Box ref={root} tabIndex={-1} sx={{ p: 1.5, outline: 'none' }}>
            <Box role='status'>
                {isRunning ? (
                    <Stack direction='row' spacing={2} sx={{ alignItems: 'center', p: 0.5 }}>
                        <CircularProgress size={24} />
                        <Box>
                            <Typography>{getJobText(job)}</Typography>
                            <Typography variant='body2' color='textSecondary'>{globalize.translate(isInPlayer ? 'SubtitlesSearchingHint' : 'SubtitlesLookingHint')}</Typography>
                        </Box>
                    </Stack>
                ) : (
                    <Alert severity={isDone ? 'success' : 'info'}>
                        <Typography component='div' sx={{ fontWeight: 600 }}>{getJobText(job)}</Typography>
                        {isMachineTranslated && globalize.translate('SubtitlesMachineHint')}
                        {step === 'Nothing' && globalize.translate('SubtitlesKeepLooking')}
                        {problem?.text}
                    </Alert>
                )}
            </Box>
            <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
                {isDone && <Button variant='outlined' color='inherit' onClick={onOthers} sx={button}>{globalize.translate('SubtitlesChoose')}</Button>}
                {!isRunning && !isDone && problem?.canRetry !== false && <Button variant='outlined' color='inherit' startIcon={<Refresh />} onClick={onAgain} sx={button}>{globalize.translate('SubtitlesTryAgain')}</Button>}
                <Button variant='text' color='inherit' onClick={forgetLanguageJob} sx={button}>{globalize.translate(isRunning ? 'ButtonCancel' : 'SubtitlesGetLanguage')}</Button>
            </Stack>
        </Box>
    );
};

interface LanguageHereProps {
    tag: string
    onChooseOthers: (tag: string) => void
}

const getTitle = (tag: string) => {
    const locale = globalize.getCurrentLocale() || 'en';
    const name = getLanguageName(tag, locale);
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
};

const LanguageHere: FC<LanguageHereProps> = ({ tag, onChooseOthers }) => {
    const onClick = useCallback(() => onChooseOthers(tag), [ onChooseOthers, tag ]);
    const title = getTitle(tag);
    return (
        <ListItem disableGutters sx={{ minHeight: 48, py: 0, px: 2, gap: 1 }}>
            <Box sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                {title}
                <Box component='span' sx={{ ml: 1, color: 'success.light', fontSize: '0.9em' }}>{globalize.translate('SubtitlesLanguageReady')}</Box>
            </Box>
            <Button variant='text' color='inherit' onClick={onClick} aria-label={`${title}: ${globalize.translate('SubtitlesChoose')}`} sx={{ flexShrink: 0, minHeight: 44, textTransform: 'none', opacity: 0.8 }}>
                {globalize.translate('SubtitlesChoose')}
            </Button>
        </ListItem>
    );
};

interface GetLanguageProps {
    sourceId: string
    /** The languages that are here already. */
    here: string[]
    /** What somebody asked for together with the film. */
    asked?: string[]
    isInPlayer?: boolean
    onChooseOthers: (tag: string) => void
}

/** Subtitles in any language: which ones there are, and a list to get another from. */
const GetLanguage: FC<GetLanguageProps> = ({ sourceId, here, asked, isInPlayer = false, onChooseOthers }) => {
    const { api } = useApi();
    const job = useSyncExternalStore(subscribeToLanguageJob, getLanguageJob);
    // Some names are only known once the list of the server is here
    useSubtitleLanguages();

    const onPick = useCallback((tag: string) => {
        if (api) void startLanguageJob(api, sourceId, tag);
    }, [ api, sourceId ]);
    const onAgain = useCallback(() => {
        if (api && job) void startLanguageJob(api, sourceId, job.tag, true);
    }, [ api, job, sourceId ]);

    if (job?.sourceId === sourceId) return <JobStatus job={job} isInPlayer={isInPlayer} onAgain={onAgain} onChooseOthers={onChooseOthers} />;

    const heading = { px: 2, pt: 1, pb: 0.5, fontSize: '0.95rem', fontWeight: 600, color: 'text.secondary' } as const;
    const missing = asked?.filter(tag => !here.includes(tag)) ?? [];
    return (
        <Box>
            {missing.length > 0 && (
                <Box sx={{ mx: 2, mt: 1, mb: 1.5, p: 1.5, border: '1px solid rgba(205, 192, 224, .28)', borderRadius: 3 }}>
                    <Typography sx={{ fontWeight: 600 }}>{globalize.translate('SubtitlesStillLooking', missing.map(getTitle).join(', '))}</Typography>
                    <Typography variant='body2' sx={{ mt: 0.5, color: 'text.secondary' }}>{globalize.translate('SubtitlesStillLookingHelp')}</Typography>
                </Box>
            )}
            {here.length > 0 && (
                <>
                    <Typography component='h3' sx={heading}>{globalize.translate('SubtitlesHereAlready')}</Typography>
                    <List dense sx={{ p: 0 }}>
                        {here.map(tag => <LanguageHere key={tag} tag={tag} onChooseOthers={onChooseOthers} />)}
                    </List>
                    <Typography component='h3' sx={heading}>{globalize.translate('SubtitlesGetLanguage')}</Typography>
                </>
            )}
            <LanguagePicker hidden={here} onPick={onPick} hasFocus={hasMouse()} />
        </Box>
    );
};

export default GetLanguage;
