import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { describe, expect, it } from 'vitest';

import { getEpisodeChoices } from './episodeChoices';

const make = (count: number, seen = 0): BaseItemDto[] => Array.from({ length: count }, (_, i) => ({
    Id: `e${i + 1}`, CanDownload: true, UserData: { Played: i < seen } as BaseItemDto['UserData'], MediaSources: [ { Size: 100 } ]
}));
const show = (episodes: BaseItemDto[], taken: string[] = []) => getEpisodeChoices(episodes, taken).map(i => `${i.key} ${i.episodes.map(e => e.Id).join('')} ${i.size}`);

describe('the choices of episodes to take along', () => {
    it('are the next ones, all that were not seen, and everything', () => {
        expect(show(make(6, 2))).toEqual([ 'next e3e4e5 300', 'unseen e3e4e5e6 400', 'all e1e2e3e4e5e6 600' ]);
    });

    it('are not offered twice', () => {
        expect(show(make(3))).toEqual([ 'all e1e2e3 300' ]);
        expect(show(make(5))).toEqual([ 'next e1e2e3 300', 'all e1e2e3e4e5 500' ]);
        expect(show(make(4, 4))).toEqual([ 'all e1e2e3e4 400' ]);
    });

    it('leave out what is on the phone, and what may not be downloaded', () => {
        expect(show(make(3), [ 'e1', 'e2' ])).toEqual([ 'all e3 100' ]);
        expect(show(make(2), [ 'e1', 'e2' ])).toEqual([]);
        expect(show([ { Id: 'x', CanDownload: false } ])).toEqual([]);
    });
});
