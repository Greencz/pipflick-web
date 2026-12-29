import BookmarkAdd from '@mui/icons-material/BookmarkAdd';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import DialogContent from '@mui/material/DialogContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import type { SxProps, Theme } from '@mui/material/styles';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type PropsWithChildren, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { openSaveDialog } from '../social/saveStore';

import { askFor } from './api';
import OnlyQuality from './OnlyQuality';
import { getExpectation, getQualityName } from './quality';
import QualityCards from './QualityCards';
import SeasonPicker from './SeasonPicker';
import SubtitleChoice, { SubtitleList } from './SubtitleChoice';
import type { AskOutcome, FoundMedia, MediaQuality, MediaRequest, QualityOffer, SeriesSeasons } from './types';
import { useSubtitlePicks } from './useSubtitlePicks';
import { getErrorText, getFoundText, getOutcomeText } from './utils';

/** The end of the window fades as long as there is more below it. */
const FADE = {
    pb: 0,
    '&::after': {
        content: '""',
        display: 'block',
        position: 'sticky',
        bottom: 0,
        height: 40,
        background: theme => `linear-gradient(transparent, ${theme.palette.background.paper})`,
        pointerEvents: 'none'
    }
} as const satisfies SxProps<Theme>;

/** What is in the library is saved from its own page. */
const isMissing = ({ Kind, ItemId }: FoundMedia, series?: SeriesSeasons) => !ItemId && (Kind === 'Movie' || (!!series && !series.ItemId));

const canAskForFilm = ({ State }: FoundMedia) => State === 'None' || State === 'Declined';

const canAskForMore = ({ Seasons, IsEnded, WantsNewEpisodes }: SeriesSeasons) => (
    Seasons.some(i => i.State === 'None') || (!IsEnded && !WantsNewEpisodes)
);

const getAskText = ({ Kind, IsComing, AskedBy }: FoundMedia, hasToWait: boolean) => {
    if (Kind === 'Movie' && (IsComing || AskedBy.length)) return globalize.translate('RequestMeToo');
    return globalize.translate(hasToWait ? 'RequestAsk' : 'RequestGet');
};

interface AskButtonsProps {
    canAsk: boolean
    canSave: boolean
    isDisabled: boolean
    text: string
    error?: string
    onAsk: () => void
    onSave: () => void
}

/** Outside of what scrolls, so that they are in sight below many seasons too. */
const AskButtons: FC<AskButtonsProps> = ({ canAsk, canSave, isDisabled, text, error, onAsk, onSave }) => {
    if (!canAsk && !canSave) return null;
    return (
        <Stack spacing={1.5} sx={{ px: 3, pt: 1.5, pb: 2.5 }}>
            {error && <Alert severity='error'>{error}</Alert>}
            {canAsk && <Button variant='contained' fullWidth disabled={isDisabled} onClick={onAsk} sx={{ minHeight: 52 }}>{text}</Button>}
            {canAsk && <Typography variant='body2' sx={{ color: 'text.secondary', textAlign: 'center' }}>{globalize.translate('RequestYouWillBeTold')}</Typography>}
            {canSave && <Button variant='text' color='inherit' fullWidth startIcon={<BookmarkAdd />} onClick={onSave} sx={{ minHeight: 44 }}>{globalize.translate('RequestSave')}</Button>}
        </Stack>
    );
};

const AskedBy: FC<{ media: FoundMedia }> = ({ media }) => {
    if (!media.AskedBy.length) return null;
    return <Typography sx={{ mb: 1, color: 'primary.light' }}>{globalize.translate(media.IsComing ? 'RequestComingFor' : 'RequestAskedBy', media.AskedBy.join(', '))}</Typography>;
};

/** What became of a film so far, and when it comes out. */
const FilmStanding: FC<{ media: FoundMedia, canAsk: boolean }> = ({ media, canAsk }) => {
    const text = getFoundText(media);
    if (!text) return null;
    return canAsk ? <Typography sx={{ mb: 1, color: 'primary.light' }}>{text}</Typography> : <Alert severity='info'>{text}</Alert>;
};

/** How long everything is that would be downloaded, or nothing when nobody knows. */
const getMinutes = (series: SeriesSeasons | undefined, chosen: number[], minutes?: number | null) => {
    if (!series) return minutes;
    const episodes = series.Seasons.filter(i => chosen.includes(i.Number)).reduce((sum, i) => sum + Math.max(0, (i.EpisodeCount ?? 0) - i.EpisodesHere), 0);
    return series.Minutes && episodes ? series.Minutes * episodes : undefined;
};

/** Most people start with the first season they don't have. */
const getFirstSeason = (series?: SeriesSeasons) => series?.Seasons.filter(i => i.State === 'None').map(i => i.Number).slice(0, 1) ?? [];

/** "Get it in Full HD · about 8 min" */
const getChosenText = (offer: QualityOffer, quality: MediaQuality, minutes: number | null | undefined, isOut: boolean) => {
    const { time } = getExpectation(offer, quality, minutes);
    return [ globalize.translate('RequestGetIn', getQualityName(quality)), time && isOut && globalize.translate('RequestAbout', time) ].filter(Boolean).join(' · ');
};

const HideSwitch: FC<{ isHidden: boolean, onHide: (event: ChangeEvent, isOn: boolean) => void }> = ({ isHidden, onHide }) => {
    const { user } = useApi();
    return (
        <>
            <FormControlLabel control={<Switch checked={isHidden} onChange={onHide} />} label={globalize.translate('RequestHide')} sx={{ minHeight: 48 }} />
            {isHidden && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate(user?.Policy?.IsAdministrator ? 'RequestHideHelpOwner' : 'RequestHideHelp')}</Typography>}
        </>
    );
};

interface AnswerProps {
    outcome: AskOutcome
    media: FoundMedia
    /** What is above says it already. */
    isSaid: boolean
    onClose: () => void
}

/** What became of asking. */
const Answer: FC<PropsWithChildren<AnswerProps>> = ({ outcome, media, isSaid, onClose, children }) => (
    <>
        <DialogContent>
            {children}
            {!isSaid && <Alert severity={outcome === 'WaitsForSpace' ? 'warning' : 'success'}>{getOutcomeText(outcome, media.Kind === 'Series' ? null : media.DateOut)}</Alert>}
        </DialogContent>
        <Stack sx={{ px: 3, pt: 1.5, pb: 2.5 }}>
            <Button variant='contained' fullWidth onClick={onClose} sx={{ minHeight: 48 }}>{globalize.translate('ButtonClose')}</Button>
        </Stack>
    </>
);

interface AskFormProps {
    media: FoundMedia
    series?: SeriesSeasons
    offer?: QualityOffer
    minutes?: number | null
    /** Somebody has to say yes first. */
    hasToWait: boolean
    /** Part of it is on its way already, which is said above. */
    isWaiting: boolean
    /** This user asked for some of it already. */
    isMine: boolean
    /** What others asked for of the same. */
    others: MediaRequest[]
    outcome?: AskOutcome
    onOutcome: (outcome: AskOutcome) => void
    onClose: () => void
}

/** Which seasons, how sharp, and the button to ask for it. */
const AskForm: FC<PropsWithChildren<AskFormProps>> = ({ media, series, offer, minutes: length, hasToWait, isWaiting, isMine, others, outcome, onOutcome, onClose, children }) => {
    const { api } = useApi();
    const [ quality, setQuality ] = useState<MediaQuality>();
    const [ picked, setPicked ] = useState<number[]>();
    const [ wantsNew, setWantsNew ] = useState(false);
    const [ isHidden, setIsHidden ] = useState(false);
    const picks = useSubtitlePicks();
    const subtitles = picks?.chosen;
    const [ isBusy, setIsBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    const isSeries = media.Kind === 'Series';

    // Whoever waits for some of it looks at how far that is, and only now and then wants more
    const isExtra = isSeries && isMine;
    const chosen = picked ?? (isExtra ? [] : getFirstSeason(series));
    const hasChosen = !isSeries || chosen.length > 0 || wantsNew;
    // A title comes in one quality, so what is on its way already decides
    const isJoining = isWaiting || media.IsComing || media.AskedBy.length > 0;
    const wanted = isJoining ? undefined : quality ?? offer?.Usual;
    const minutes = getMinutes(series, chosen, length);

    const onAsk = useCallback(() => {
        if (!api) return;
        setIsBusy(true);
        setError(undefined);
        askFor(api, media.Kind, media.ExternalId, { seasons: chosen, wantsNewEpisodes: wantsNew, isHidden, quality: wanted, subtitles }).then(onOutcome).catch((err: unknown) => {
            console.error('[AskForm] could not ask', err);
            setError(getErrorText(err));
        }).finally(() => setIsBusy(false));
    }, [ api, chosen, isHidden, media.ExternalId, media.Kind, onOutcome, subtitles, wanted, wantsNew ]);
    const onHide = useCallback((_: ChangeEvent, isOn: boolean) => setIsHidden(isOn), []);
    const onSave = useCallback(() => {
        onClose();
        openSaveDialog({ wish: media, name: media.Title });
    }, [ media, onClose ]);

    if (outcome) {
        return <Answer outcome={outcome} media={media} isSaid={isWaiting} onClose={onClose}>{children}</Answer>;
    }

    if (picks?.isPicking) return <SubtitleList picks={picks} />;

    const canAsk = isSeries ? !!series && canAskForMore(series) : canAskForFilm(media);
    const canSave = !isWaiting && isMissing(media, series);
    const choice = canAsk && wanted ? offer : undefined;
    const isAsking = canAsk && (hasChosen || !isExtra);
    let text = choice && wanted && !hasToWait ? getChosenText(choice, wanted, minutes, !media.DateOut) : getAskText(media, hasToWait);
    if (!hasChosen) text = globalize.translate('RequestSeasonFirst');
    return (
        <>
            <DialogContent sx={FADE}>
                {children}
                {series && canAsk && <SeasonPicker series={series} isMore={isExtra} others={others} chosen={chosen} onChoose={setPicked} wantsNew={wantsNew} onWantsNew={setWantsNew} />}
                {series && !canAsk && !isWaiting && <Alert severity='info'>{globalize.translate('RequestNothingMore')}</Alert>}
                {isSeries && !isWaiting && <AskedBy media={media} />}
                {!isSeries && <FilmStanding media={media} canAsk={canAsk} />}
                {choice?.Qualities.length === 1 && wanted && <OnlyQuality offer={choice} quality={wanted} minutes={minutes} />}
                {choice && choice.Qualities.length > 1 && <QualityCards offer={choice} qualities={choice.Qualities.map(i => i.Quality)} chosen={wanted} minutes={minutes} title={globalize.translate('QualityWhich')} onChoose={setQuality} />}
                {isAsking && picks && <SubtitleChoice picks={picks} />}
                {isAsking && <HideSwitch isHidden={isHidden} onHide={onHide} />}
            </DialogContent>
            <AskButtons
                canAsk={isAsking}
                canSave={canSave}
                isDisabled={isBusy || !hasChosen}
                text={text}
                error={error}
                onAsk={onAsk}
                onSave={onSave}
            />
        </>
    );
};

export default AskForm;
