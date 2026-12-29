import { getFileTitle, getUsableAddress, readAddress } from './address';
import { createPlayer } from './players';
import { type CheckedLink, getProblem, LinkError, type LinkProblem } from './types';

/** An advertisement can be longer, but by then the site has said whether the video plays here at all. */
const START_TIMEOUT = 8000;
const TICKS_PER_MS = 10000;
const MAX_TITLE = 200;

/** Plays the start of a video without sound in this browser. Throws a LinkError when it can't be watched together. */
export const checkLink = async (text: string, place: HTMLElement): Promise<CheckedLink> => {
    const read = readAddress(text);
    if (!read.address) throw new LinkError(read.problem);
    const { address, isUpgraded } = getUsableAddress(read.address);

    let problem: LinkProblem | undefined;
    let isBlocked = false;
    const player = createPlayer(address.kind, {
        onBlocked: () => {
            isBlocked = true;
        },
        onProblem: found => {
            problem = found;
        },
        onEnded: () => { /* a very short one */ }
    });
    try {
        await player.load(place, address, 0);
        if (player.isEmbedded) {
            player.setVolume(0, true);
            player.play();
            const end = Date.now() + START_TIMEOUT;
            while (!problem && !isBlocked && !player.isLive?.() && player.getRealTime() <= 0 && Date.now() < end) {
                await new Promise(resolve => {
                    setTimeout(resolve, 100);
                });
            }
        }
        if (problem) throw new LinkError(problem);
        if (player.isLive?.()) throw new LinkError('Live');
        // Without an advertisement there is no excuse for standing still
        if (player.isEmbedded && !player.hasAds && !isBlocked && player.getRealTime() <= 0) throw new LinkError('Unknown');

        const duration = player.getDuration();
        return {
            url: address.url,
            kind: address.kind,
            title: (player.getTitle() || getFileTitle(address.url)).slice(0, MAX_TITLE),
            runTimeTicks: duration >= 1000 ? Math.round(duration * TICKS_PER_MS) : undefined,
            startMs: address.startMs
        };
    } catch (err) {
        if (isUpgraded) throw new LinkError('Insecure');
        throw getProblem(err) ? err : new LinkError('Unknown');
    } finally {
        player.destroy();
    }
};
