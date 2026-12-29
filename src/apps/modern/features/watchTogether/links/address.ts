import type { LinkKind, LinkProblem } from './types';

export interface Address {
    url: string
    kind: LinkKind
    /** What the player of a video site calls the video. */
    videoId?: string
    /** The private part of an unlisted Vimeo address. */
    hash?: string
    startMs: number
}

type ReadResult = { address: Address, problem?: never } | { address?: never, problem: LinkProblem };

const MAX_LENGTH = 2000;
const VIDEO_ID = /^[\w-]{11}$/;

/** They protect their films, so no other page can play them. */
const CLOSED_SITES = [
    'netflix.com', 'disneyplus.com', 'max.com', 'hbomax.com', 'hbogo.cz', 'primevideo.com', 'tv.apple.com', 'hulu.com', 'paramountplus.com',
    'peacocktv.com', 'skyshowtime.com', 'crunchyroll.com', 'oneplay.cz', 'voyo.cz', 'voyo.nova.cz', 'iprima.cz', 'spotify.com', 'mubi.com'
];
const LIVE_SITES = [ 'twitch.tv', 'kick.com' ];

const isSite = (host: string, sites: string[]) => sites.some(site => host === site || host.endsWith(`.${site}`));

/** Reads 90, 90s, 1m30s and 1h2m3s, as the sites write them. */
export const readStart = (text: string | null) => {
    const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(text ?? '');
    if (!match) return 0;
    const [ hours, minutes, seconds ] = match.slice(1).map(part => Number(part ?? 0));
    return (hours * 3600 + minutes * 60 + seconds) * 1000;
};

const readHashStart = (url: URL) => readStart(new URLSearchParams(url.hash.slice(1)).get('t'));

const readYouTube = (url: URL): ReadResult => {
    const parts = url.pathname.split('/').filter(Boolean);
    let videoId = url.searchParams.get('v');
    if (url.hostname.endsWith('youtu.be')) videoId = parts[0];
    else if ([ 'shorts', 'embed', 'live', 'v' ].includes(parts[0])) videoId = parts[1];
    if (!videoId || !VIDEO_ID.test(videoId)) return { problem: 'NotOneVideo' };
    const startMs = readStart(url.searchParams.get('t') ?? url.searchParams.get('start')) || readHashStart(url);
    return { address: { url: url.href, kind: 'YouTube', videoId, startMs } };
};

const readVimeo = (url: URL): ReadResult => {
    const parts = url.pathname.split('/').filter(Boolean);
    const place = parts.findIndex(part => /^\d+$/.test(part));
    if (place < 0) return { problem: 'NotOneVideo' };
    const next = parts[place + 1];
    const hash = url.searchParams.get('h') ?? (/^[\da-f]{8,}$/i.test(next ?? '') ? next : undefined);
    return { address: { url: url.href, kind: 'Vimeo', videoId: parts[place], hash, startMs: readHashStart(url) } };
};

/** An address from a disk can have spaces in its name, and those are not words around it. */
const FILE_WITH_SPACES = /^https?:\/\/[^\s/]+\/.*\.(?:mp4|m4v|mov|webm|mkv|ogv|m3u8)(?:\?\S*)?$/i;
const WITHOUT_HTTPS = /^["'(<[{«„“‘]*((?:www\.|[\w-]+(?:\.[\w-]+)+\/)\S+)$/i;
const PAIRS = new Map([ [ ')', '(' ], [ ']', '[' ], [ '}', '{' ] ]);

/** Finds it behind words too, because a field for one line glues them together. */
const findInWord = (word: string) => {
    const start = word.search(/https?:\/\//i);
    return start < 0 ? WITHOUT_HTTPS.exec(word)?.[1] : word.slice(start);
};

/** A full stop or a bracket after an address belongs to the sentence around it. */
const cutEnd = (address: string) => {
    let end = address.length;
    for (; end > 0; end--) {
        const last = address[end - 1];
        const rest = address.slice(0, end);
        const opening = PAIRS.get(last);
        const isLoose = opening ? rest.split(last).length > rest.split(opening).length : /[.,;:!?'"<>»”“’…]/.test(last);
        if (!isLoose) break;
    }
    return address.slice(0, end);
};

/** Every address in a text, without what belongs to the sentence. People often share the title with it. */
export const findAddresses = (text: string) => {
    const trimmed = text.trim();
    if (FILE_WITH_SPACES.test(trimmed) && trimmed.split('://').length === 2) return [ trimmed ];
    return [ ...new Set(trimmed.split(/\s+/).flatMap(word => findInWord(word) ?? []).map(cutEnd)) ];
};

export const readAddress = (text: string): ReadResult => {
    const found = /\s/.test(text.trim()) ? findAddresses(text) : [];
    if (found.length > 1) return { problem: 'SeveralAddresses' };
    const trimmed = found[0] ?? text.trim();
    let url: URL;
    try {
        url = new URL(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
    } catch {
        return { problem: 'NotAnAddress' };
    }
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.') && url.hostname !== 'localhost') return { problem: 'NotAnAddress' };
    if (url.username || url.password) return { problem: 'HasPassword' };
    if (url.href.length > MAX_LENGTH) return { problem: 'TooLong' };

    const host = url.hostname.toLowerCase();
    if (isSite(host, [ 'youtube.com', 'youtu.be', 'youtube-nocookie.com' ])) return readYouTube(url);
    if (isSite(host, [ 'vimeo.com' ])) return readVimeo(url);
    if (isSite(host, CLOSED_SITES) || /(?:^|\.)amazon\.[a-z.]+$/.test(host)) return { problem: 'ClosedSite' };
    if (isSite(host, LIVE_SITES)) return { problem: 'Live' };
    return { address: { url: url.href, kind: /\.m3u8$/i.test(url.pathname) ? 'Stream' : 'File', startMs: readHashStart(url) } };
};

/** YouTube doesn't play every video on a page that was opened by numbers, like http://192.168.1.5. */
export const isNumericHost = (host = window.location.hostname) => /^[\d.]+$/.test(host) || host.startsWith('[');

/** A page that came over https must not load anything over http. */
export const isBlockedByHttps = (url: string, pageProtocol = window.location.protocol) => pageProtocol === 'https:' && url.startsWith('http:');

/** A name for a video that has none, from the end of its address. */
export const getFileTitle = (address: string) => {
    const url = new URL(address);
    const name = url.pathname.split('/').pop() ?? '';
    let title = name;
    try {
        title = decodeURIComponent(name);
    } catch { /* it stays as it is */ }
    title = title.replace(/\.\w{2,5}$/, '').replace(/[_+.]+/g, ' ').trim();
    return title || url.hostname;
};

/** What this page can load. Many sites that were given with http also answer to https. */
export const getUsableAddress = (address: Address, pageProtocol = window.location.protocol): { address: Address, isUpgraded: boolean } => {
    const isUpgraded = isBlockedByHttps(address.url, pageProtocol);
    return { address: isUpgraded ? { ...address, url: address.url.replace(/^http:/, 'https:') } : address, isUpgraded };
};
