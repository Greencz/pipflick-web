import type { LinkKind } from '../types';
import { FilePlayer } from './filePlayer';
import type { LinkPlayer, PlayerEvents } from './types';
import { VimeoPlayer } from './vimeoPlayer';
import { YouTubePlayer } from './youTubePlayer';

import './players.scss';

export const createPlayer = (kind: LinkKind, events: PlayerEvents): LinkPlayer => {
    switch (kind) {
        case 'YouTube': return new YouTubePlayer(events);
        case 'Vimeo': return new VimeoPlayer(events);
        default: return new FilePlayer(events);
    }
};
