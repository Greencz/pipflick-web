import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';

import type { SubtitleFits } from 'components/playback/subtitleFits';
import type { SubtitleKind } from 'components/subtitleLook/LookEditor';

import { getLanguageName, toTag } from './languages';
import type { FoundSubtitle } from './types';

/** "+1.5 s", "−0.2 s" or "0 s". */
export const formatTiming = (milliseconds: number) => {
    const seconds = Math.abs(milliseconds) / 1000;
    let sign = '';
    if (milliseconds > 0) sign = '+';
    else if (milliseconds < 0) sign = '\u2212';
    return `${sign}${seconds.toFixed(seconds % 1 ? 1 : 0)} s`;
};

/** The languages that were found, those somebody wants first. */
export const getLanguages = (results: FoundSubtitle[], preferred: string[]) => {
    const rank = (language: string) => {
        const index = preferred.findIndex(i => language.toLowerCase().startsWith(i.toLowerCase()));
        return index < 0 ? preferred.length : index;
    };
    return [ ...new Set(results.map(i => i.Language)) ].sort((a, b) => rank(a) - rank(b));
};

/** The name of the language and what else tells this track from others, without technical words. */
export const describeTrack = (track: MediaStream, locale: string, translate: (key: string) => string) => {
    const language = track.LocalizedLanguage || (track.Language && track.Language !== 'und' && getLanguageName(track.Language, locale));
    const title = track.Title?.trim();
    const name = language || title || translate('SubtitlesNoName');
    const details = [
        title !== name && title,
        track.IsForced && translate('SubtitlesForced'),
        track.IsHearingImpaired && translate('SubtitlesHearingImpaired')
    ].filter((i): i is string => !!i);
    return { name: name.charAt(0).toLocaleUpperCase(locale) + name.slice(1), details };
};

/** Separates the tracks that belong to another film. The one that is on always stays visible. */
export const splitTracks = (tracks: MediaStream[], fits: SubtitleFits, current: number) => {
    const isWrong = (track: MediaStream) => track.Index !== current && fits.get(track.Index ?? -1)?.State === 'DoesNotFit';
    return { good: tracks.filter(i => !isWrong(i)), wrong: tracks.filter(isWrong) };
};

/** The languages a film has whole subtitles in. Those for foreign parts only don't count. */
export const getTrackLanguages = (tracks: MediaStream[]) => [
    ...new Set(tracks.filter(i => !i.IsForced).map(i => toTag(i.Language)).filter((i): i is string => !!i))
];

/** Stands for all tracks that don't say their language. */
export const NO_LANGUAGE = 'none';

export const getTrackLanguage = (track: MediaStream) => toTag(track.Language) ?? NO_LANGUAGE;

/** The tracks of each language, in the order of the film. */
export const groupTracks = (tracks: MediaStream[]) => {
    const groups = new Map<string, MediaStream[]>();
    for (const track of tracks) {
        const tag = getTrackLanguage(track);
        groups.set(tag, [ ...(groups.get(tag) ?? []), track ]);
    }
    return groups;
};

/** The one most people want: it fits, it is for the whole film, it doesn't describe sounds, and it needs no name of its own. */
export const pickTrack = (tracks: MediaStream[], fits: SubtitleFits) => {
    const rank = (track: MediaStream) => {
        const state = fits.get(track.Index ?? -1)?.State;
        let order = 1;
        if (state === 'DoesNotFit') order = 2;
        else if (state === 'Fits' || state === 'Corrected') order = 0;
        // A few lines are not what somebody means who picks a language, whether they fit or not
        return Number(!!track.IsForced) * 100 + order * 10 + Number(!!track.IsHearingImpaired) * 2 + Number(!!track.Title?.trim());
    };
    return [ ...tracks ].sort((a, b) => rank(a) - rank(b)).at(0);
};

/** What the technical word says is said in plain words anyway. */
const isShortForSounds = (text: string) => /^(sdh|cc|hi)$/i.test(text);

/** Tells the tracks of one language apart, for example "Normal", "Also describe sounds" and "Normal 2". */
export const nameVersions = (tracks: MediaStream[], locale: string, translate: (key: string) => string) => {
    const counts = new Map<string, number>();
    return tracks.map(track => {
        const { name, details } = describeTrack(track, locale, translate);
        const words = [
            getTrackLanguage(track) === NO_LANGUAGE && name,
            ...details.filter(i => !track.IsHearingImpaired || !isShortForSounds(i))
        ].filter((i): i is string => !!i);
        const text = words.join(' \u00b7 ') || translate('Normal');
        const title = text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
        const count = (counts.get(title) ?? 0) + 1;
        counts.set(title, count);
        return count > 1 ? `${title} ${count}` : title;
    });
};

const STYLED_CODECS = [ 'ass', 'ssa' ];
const PICTURE_CODECS = [ 'pgssub', 'dvdsub', 'vobsub', 'dvbsub' ];

/** What the look of the viewer can do for a track. Without one there is nothing to say. */
export const getSubtitleKind = (track?: MediaStream): SubtitleKind | undefined => {
    if (!track) return undefined;
    const codec = track.Codec?.toLowerCase() ?? '';
    // The server puts some of them into the picture
    if (PICTURE_CODECS.includes(codec) || track.DeliveryMethod === 'Encode') return 'picture';
    return STYLED_CODECS.includes(codec) ? 'styled' : 'text';
};
