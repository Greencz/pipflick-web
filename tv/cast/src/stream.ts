/** From what the server answers to what the player gets and what the phone or computer is told. No side effects. */
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';

export const TICKS = 1e7;

export interface Stream {
    url: string
    contentType: string
    method: 'DirectPlay' | 'Transcode'
    /** How the pieces are packed. The player would take MPEG-TS for granted, and then never start. */
    pieces?: 'mp4' | 'ts'
}

/** Of several versions of a film, the one that needs the least work. */
export const chooseSource = (sources: MediaSourceInfo[]): MediaSourceInfo | undefined => (
    sources.find(i => i.SupportsDirectPlay)
    ?? sources.find(i => i.SupportsDirectStream)
    ?? sources.find(i => i.SupportsTranscoding && i.TranscodingUrl)
);

const TYPES: Record<string, string> = { m4v: 'video/mp4', m4a: 'audio/mp4', mp3: 'audio/mpeg' };

export const makeStream = (item: BaseItemDto, source: MediaSourceInfo, address: string, token: string): Stream => {
    if (!source.SupportsDirectPlay && !source.SupportsDirectStream) {
        return {
            url: address + source.TranscodingUrl,
            contentType: 'application/x-mpegURL',
            method: 'Transcode',
            pieces: source.TranscodingContainer?.toLowerCase() === 'mp4' ? 'mp4' : 'ts'
        };
    }
    const container = (source.Container ?? '').toLowerCase().split(',')[0];
    const isAudio = item.MediaType === 'Audio';
    const query = new URLSearchParams({ static: 'true', mediaSourceId: source.Id ?? '', ApiKey: token });
    if (source.ETag) query.set('tag', source.ETag);
    if (source.LiveStreamId) query.set('liveStreamId', source.LiveStreamId);
    return {
        url: `${address}/${isAudio ? 'Audio' : 'Videos'}/${item.Id}/stream.${container}?${query}`,
        contentType: TYPES[container] ?? `${isAudio ? 'audio' : 'video'}/${container}`,
        method: 'DirectPlay'
    };
};

/** The address of the lines of a subtitle track, or nothing when the server draws them into the picture. */
export const getLinesUrl = (track: MediaStream | undefined, address: string) => {
    if (track?.DeliveryMethod !== 'External' || !track.DeliveryUrl) return undefined;
    const url = track.IsExternalUrl ? track.DeliveryUrl : address + track.DeliveryUrl;
    return url.replace(/\.vtt(?=\?|$)/, '.js');
};

export const findSubtitles = (source: MediaSourceInfo | undefined, index: number | null | undefined) => (
    source?.MediaStreams?.find(i => i.Type === 'Subtitle' && i.Index === index)
);

export const getImage = (address: string, id: string, type: string, tag: string, width: number) => (
    `${address}/Items/${id}/Images/${type}?maxWidth=${width}&quality=90&tag=${encodeURIComponent(tag)}`
);

/** The wide picture behind everything. */
export const getBackdrop = (item: BaseItemDto, address: string) => {
    if (item.Id && item.BackdropImageTags?.length) return getImage(address, item.Id, 'Backdrop', item.BackdropImageTags[0], 1920);
    if (item.ParentBackdropItemId && item.ParentBackdropImageTags?.length) return getImage(address, item.ParentBackdropItemId, 'Backdrop', item.ParentBackdropImageTags[0], 1920);
    return undefined;
};

/** The picture of the item itself: a poster, a scene of an episode, a cover. */
export const getPicture = (item: BaseItemDto, address: string, width = 600) => {
    if (item.Id && item.ImageTags?.Primary) return getImage(address, item.Id, 'Primary', item.ImageTags.Primary, width);
    if (item.AlbumId && item.AlbumPrimaryImageTag) return getImage(address, item.AlbumId, 'Primary', item.AlbumPrimaryImageTag, width);
    if (item.SeriesId && item.SeriesPrimaryImageTag) return getImage(address, item.SeriesId, 'Primary', item.SeriesPrimaryImageTag, width);
    return undefined;
};

/** The big line and the one below it. */
export const getTitles = (item: BaseItemDto): [string, string] => {
    const name = item.Name ?? '';
    if (item.Type === 'Episode' && item.SeriesName) {
        const number = [ [ 'S', item.ParentIndexNumber ], [ 'E', item.IndexNumber ] ].filter(([ , value ]) => value != null).map(i => i.join('')).join(' ');
        return [ item.SeriesName, [ number, name ].filter(Boolean).join(' · ') ];
    }
    if (item.MediaType === 'Audio') return [ name, item.Artists?.join(', ') || item.AlbumArtist || '' ];
    return [ name, item.ProductionYear ? String(item.ProductionYear) : '' ];
};

/** What Google shows about it on phones and speakers in the same home. */
export const makeMetadata = (item: BaseItemDto, address: string) => {
    const [ title, subtitle ] = getTitles(item);
    const picture = getPicture(item, address);
    // 0 is the plain kind, with a title and a line below it
    return { metadataType: 0, title, subtitle, images: picture ? [ { url: picture } ] : [] };
};

export interface Report {
    ItemId?: string
    MediaSourceId?: string | null
    PlaySessionId?: string | null
    LiveStreamId?: string | null
    PlayMethod: Stream['method']
    PositionTicks: number
    AudioStreamIndex?: number | null
    SubtitleStreamIndex?: number | null
    CanSeek: boolean
    IsPaused: boolean
    IsMuted: boolean
    VolumeLevel: number
    RepeatMode: string
}

/** Without what nobody asks for: a message may have 64 KB, and some films come with a hundred tracks. */
const makeSmall = (track: MediaStream) => ({
    Index: track.Index,
    Type: track.Type,
    Codec: track.Codec,
    Language: track.Language,
    Title: track.Title,
    DisplayTitle: track.DisplayTitle,
    IsDefault: track.IsDefault,
    IsForced: track.IsForced,
    IsExternal: track.IsExternal,
    Channels: track.Channels ?? undefined,
    Height: track.Height ?? undefined,
    Width: track.Width ?? undefined
});

/**
 * How it goes, in the shape that `chromecastPlayer` of the web client understands. Jellyfin's receiver sends the same.
 */
export const makeState = (item: BaseItemDto, source: MediaSourceInfo | undefined, report: Report, next?: BaseItemDto) => {
    const backdropId = item.BackdropImageTags?.length ? item.Id : item.ParentBackdropItemId;
    let poster = [ item.Id, item.ImageTags?.Primary ];
    if (item.SeriesPrimaryImageTag) poster = [ item.SeriesId ?? undefined, item.SeriesPrimaryImageTag ];
    else if (!item.ImageTags?.Primary && item.AlbumPrimaryImageTag) poster = [ item.AlbumId ?? undefined, item.AlbumPrimaryImageTag ];
    return {
        ItemId: item.Id,
        PlayState: report,
        NowPlayingItem: {
            Id: item.Id,
            ServerId: item.ServerId,
            Name: item.Name,
            Type: item.Type,
            MediaType: item.MediaType,
            RunTimeTicks: source?.RunTimeTicks ?? item.RunTimeTicks ?? null,
            Chapters: item.Chapters ?? [],
            MediaStreams: source?.MediaStreams?.map(makeSmall) ?? [],
            IndexNumber: item.IndexNumber,
            IndexNumberEnd: item.IndexNumberEnd,
            ParentIndexNumber: item.ParentIndexNumber,
            ProductionYear: item.ProductionYear,
            PremiereDate: item.PremiereDate,
            SeriesName: item.SeriesName,
            Album: item.Album,
            Artists: item.Artists,
            PrimaryImageItemId: poster[0],
            PrimaryImageTag: poster[1],
            BackdropItemId: backdropId,
            BackdropImageTag: item.BackdropImageTags?.[0] ?? item.ParentBackdropImageTags?.[0],
            LogoItemId: item.ImageTags?.Logo ? item.Id : item.ParentLogoItemId,
            LogoImageTag: item.ImageTags?.Logo ?? item.ParentLogoImageTag
        },
        NextMediaType: next?.MediaType
    };
};

/** 1:02:03, or 2:03. */
export const formatTime = (seconds: number) => {
    const all = Math.max(0, Math.floor(seconds || 0));
    const [ hours, minutes, rest ] = [ Math.floor(all / 3600), Math.floor(all / 60) % 60, all % 60 ];
    const two = (value: number) => String(value).padStart(2, '0');
    return hours ? `${hours}:${two(minutes)}:${two(rest)}` : `${minutes}:${two(rest)}`;
};
