import type { CheckedLink } from '../links/types';
import type { NewPick, WatchPick } from './types';

/** An address the server knows already, as something to play or to suggest. */
export const toLink = ({ Link }: WatchPick): CheckedLink => ({
    url: Link!.Url, kind: Link!.Kind, title: Link!.Title, runTimeTicks: Link!.RunTimeTicks ?? undefined, startMs: 0
});

/** What was picked before, to pick it again. */
export const toNewPick = (pick: WatchPick): NewPick => (pick.ItemId ? { itemId: pick.ItemId } : { link: toLink(pick) });
