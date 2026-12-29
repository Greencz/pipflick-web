import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import type { CheckedLink } from '../links/types';
import WatchLinkForm from '../links/WatchLinkForm';
import type { WatchGroup } from '../types';
import { IdeaTile } from './IdeaTile';
import type { NewPick } from './types';
import { useIdeas } from './useIdeas';

import './choose.scss';

interface PickIdeasProps {
    group: WatchGroup
    /** What is chosen already. */
    takenIds: string[]
    isBusy?: boolean
    /** The form shows why it failed. */
    onPick: (pick: NewPick, name: string) => Promise<void> | void
    /** The posters have no place for that. */
    onError: (err: unknown) => void
}

/** Something to watch: a name, an address, or one press on a poster. */
const PickIdeas: FC<PickIdeasProps> = ({ group, takenIds, isBusy, onPick, onError }) => {
    const ideas = useIdeas(group, takenIds);
    const onLink = useCallback((link: CheckedLink) => onPick({ link }, link.title), [ onPick ]);
    const onFilm = useCallback(async ({ Id: id, Name: name }: Pick<BaseItemDto, 'Id' | 'Name'>) => onPick({ itemId: id! }, name ?? ''), [ onPick ]);
    const onIdea = useCallback((id: string, name: string) => {
        onFilm({ Id: id, Name: name }).catch(onError);
    }, [ onError, onFilm ]);

    const rows = [ [ 'ChooseFromLists', ideas.saved ], [ 'ChooseUnseen', ideas.unseen ] ] as const;
    return (
        <>
            <WatchLinkForm onLink={onLink} onFilm={onFilm} hasWholeSeries />
            {rows.map(([ key, items ]) => items.length > 0 && (
                <section key={key} aria-label={globalize.translate(key)}>
                    <Typography variant='h4' sx={{ mb: 1, fontSize: '1rem', color: 'text.secondary' }}>{globalize.translate(key)}</Typography>
                    <ul className='ideas'>{items.map(i => <IdeaTile key={i.Id} item={i} isBusy={!!isBusy} onSuggest={onIdea} />)}</ul>
                </section>
            ))}
        </>
    );
};

export default PickIdeas;
