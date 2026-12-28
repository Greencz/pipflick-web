/**
 * Remembers which sound and subtitles someone picked, so every way of starting a film uses them:
 * the film page, a poster, the home screen or a group.
 *
 * A track is remembered by what it is (language, title, file), not only by its number, because adding a
 * subtitle file to a film renumbers all its tracks.
 */
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';

export type TrackType = 'Audio' | 'Subtitle';

interface StoredTrack {
    index: number;
    signature: string | null;
}

type Choices = Record<string, Partial<Record<TrackType, StoredTrack>>>;

const STORAGE_KEY = 'trackChoices';
const MAX_SOURCES = 200;

export const TRACK_OFF = -1;

const signatureOf = (stream: MediaStream) => JSON.stringify([
    stream.Type,
    stream.Language || '',
    stream.Title || '',
    stream.Codec || '',
    !!stream.IsForced,
    !!stream.IsHearingImpaired,
    stream.IsExternal ? stream.Path || 'external' : ''
]);

const load = (): Choices => {
    try {
        return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}') as Choices;
    } catch {
        return {};
    }
};

const save = (choices: Choices) => {
    try {
        const entries = Object.entries(choices).slice(-MAX_SOURCES);
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch (err) {
        console.warn('[trackChoice] could not save the choice', err);
    }
};

/** Find a stream by its number. The number is not always its position in the list. */
export const findStream = (source: MediaSourceInfo | null | undefined, index: number | null | undefined) => (
    index == null ? undefined : source?.MediaStreams?.find(stream => stream.Index === index)
);

export function rememberTrack(source: MediaSourceInfo | null | undefined, type: TrackType, index: number) {
    if (!source?.Id || Number.isNaN(index)) return;

    const stream = findStream(source, index);
    if (index !== TRACK_OFF && stream?.Type !== type) return;

    const choices = load();
    const previous = choices[source.Id];
    // Last changed goes last, so the oldest choices are dropped first
    delete choices[source.Id];
    choices[source.Id] = {
        ...previous,
        [type]: { index, signature: stream ? signatureOf(stream) : null }
    };
    save(choices);
}

/** The number of the track picked for this file, or undefined when nothing was picked or the track is gone. */
export function getChosenTrack(source: MediaSourceInfo | null | undefined, type: TrackType): number | undefined {
    const track = source?.Id ? load()[source.Id]?.[type] : undefined;
    if (!track) return undefined;
    if (track.index === TRACK_OFF) return TRACK_OFF;

    const sameTracks = (source?.MediaStreams || []).filter(stream => signatureOf(stream) === track.signature);
    const match = sameTracks.find(stream => stream.Index === track.index) || sameTracks[0];
    return match?.Index;
}
