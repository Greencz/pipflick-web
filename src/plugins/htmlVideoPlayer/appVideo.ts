/*
 * The app on a TV can play the film itself, in a layer behind the page. It knows more formats than the browser inside it, so
 * the server has less to convert. The app gives the video element another inside: it still has a time, plays, pauses and
 * tells about it, so everything that looks at the element goes on working. Only its picture is somewhere else.
 */

export interface AppVideo extends HTMLVideoElement {
    /** Set by the app, for the shape of a picture that does not fill the screen. */
    setFit?: (fit: string) => void
    /** Which of the languages is heard from the start, counted among the ones the film has. Below zero, the app decides. */
    setFirstSound?: (index: number) => void
}

const played = new WeakSet<HTMLVideoElement>();

/** Lets the app play what this element gets, if it wants to. */
export const offerToApp = (video: HTMLVideoElement) => {
    if (window.NativeShell?.attachVideo?.(video) === true) played.add(video);
    return played.has(video);
};

interface Sounds {
    DefaultAudioStreamIndex?: number | null
    MediaStreams?: { Type?: string, Index?: number }[] | null
}

/** What the server converts has only one language. */
export const getFirstSound = ({ DefaultAudioStreamIndex, MediaStreams }: Sounds, playMethod: string) => (
    playMethod === 'Transcode' ? -1 : (MediaStreams ?? []).filter(i => i.Type === 'Audio').findIndex(i => i.Index === DefaultAudioStreamIndex)
);

export const isPlayedByApp = (video?: HTMLVideoElement | null) => !!video && played.has(video);
