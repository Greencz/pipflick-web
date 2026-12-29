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
