import globalize from 'lib/globalize';

import { formatMinutes } from '../statistics/utils';

import type { MediaQuality, QualityOffer } from './types';

export const QUALITIES: MediaQuality[] = [ 'Sd', 'Hd', 'FullHd', 'Uhd' ];

/** Looking for a copy and putting it in its place takes a while too, however quick the download is. */
const MINUTES_AROUND = 2;

/** "Full HD" */
export const getQualityName = (quality: MediaQuality) => globalize.translate(`Quality${quality}`);

/** "Good on a television" */
export const getQualityHelp = (quality: MediaQuality) => globalize.translate(`Quality${quality}Help`);

export const isBetter = (quality: MediaQuality, than?: MediaQuality | null) => !!than && QUALITIES.indexOf(quality) > QUALITIES.indexOf(than);

/** "2.3 GB". Nobody needs to know more exactly than that. */
export const formatSize = (bytes: number) => {
    const gigabytes = bytes / 1e9;
    const isSmall = gigabytes < 0.95;
    const value = isSmall ? Math.max(1, Math.round(bytes / 1e7) * 10) : gigabytes;
    return `${new Intl.NumberFormat(globalize.getCurrentLocale(), { maximumFractionDigits: !isSmall && value < 10 ? 1 : 0 }).format(value)} ${isSmall ? 'MB' : 'GB'}`;
};

export interface Expectation {
    size?: string
    time?: string
}

/** How big something will be and when it will be here, as far as anybody can tell. */
export const getExpectation = (offer: QualityOffer, quality: MediaQuality, minutes?: number | null): Expectation => {
    const rate = offer.Qualities.find(i => i.Quality === quality)?.MegabytesPerMinute;
    if (!rate || !minutes) return {};
    const megabytes = rate * minutes;
    const speed = offer.MegabytesPerSecond;
    return {
        size: formatSize(megabytes * 1e6),
        time: speed ? formatMinutes(Math.ceil(megabytes / speed / 60) + MINUTES_AROUND) : undefined
    };
};
