import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import React, { type FC, useEffect, useState } from 'react';

import { useHeroItems } from 'components/cinemaHero/useHeroItems';
import { useApi } from 'hooks/useApi';
import { useItem } from 'hooks/useItem';
import datetime from 'scripts/datetime';
import { getItemBackdropImageUrl } from 'utils/jellyfin-apiclient/backdropImage';

/** Whoever runs along a row doesn't want a new picture for every film on the way. */
const SETTLE_DELAY = 250;

const getMeta = (item: BaseItemDto) => {
    if (item.Type === BaseItemKind.Episode) {
        const number = item.ParentIndexNumber != null && item.IndexNumber != null ? `S${item.ParentIndexNumber}:E${item.IndexNumber}` : undefined;
        return [ number, item.Name ];
    }
    return [ item.ProductionYear, item.RunTimeTicks ? datetime.getDisplayDuration(item.RunTimeTicks) : undefined, item.Genres?.[0] ];
};

/** The picture and the words of the film that is chosen in the rows below. */
const TvHero: FC = () => {
    const { __legacyApiClient__: apiClient } = useApi();
    const { data: items } = useHeroItems();
    const [ chosenId, setChosenId ] = useState<string>();
    const { data: chosen } = useItem(chosenId);
    const [ shown, setShown ] = useState<BaseItemDto>();
    const item = shown ?? items?.[0];

    // The last film stays until the next one is there
    useEffect(() => {
        if (chosen) setShown(chosen as BaseItemDto);
    }, [ chosen ]);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        const onFocus = ({ target }: FocusEvent) => {
            const id = (target as HTMLElement).closest('.homeRows .card[data-id]')?.getAttribute('data-id');
            clearTimeout(timer);
            if (id) timer = setTimeout(() => setChosenId(id), SETTLE_DELAY);
        };
        window.addEventListener('focusin', onFocus);
        return () => {
            clearTimeout(timer);
            window.removeEventListener('focusin', onFocus);
        };
    }, []);

    if (!item) return <div className='tvHero' />;

    const imageUrl = apiClient && getItemBackdropImageUrl(apiClient, item, { maxWidth: Math.min(1920, Math.round(window.innerWidth * (window.devicePixelRatio || 1))) });
    return (
        <div className='tvHero' aria-live='polite'>
            {imageUrl && <img key={imageUrl} className='tvHero-image' src={imageUrl} alt='' />}
            <div className='tvHero-shade' />
            <div className='tvHero-text'>
                <h1 className='tvHero-title'>{item.SeriesName || item.Name}</h1>
                <p className='tvHero-meta'>{getMeta(item).filter(Boolean).join(' · ')}</p>
                {item.Overview && <p className='tvHero-overview'>{item.Overview}</p>}
            </div>
        </div>
    );
};

export default TvHero;
