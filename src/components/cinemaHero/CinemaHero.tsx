import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import classNames from 'classnames';
import React, { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { watchTogether } from 'apps/modern/features/watchTogether/watchTogether';
import BrandMark from 'branding/BrandMark';
import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getItemBackdropImageUrl } from 'utils/jellyfin-apiclient/backdropImage';

import { useHeroItems } from './useHeroItems';

import './cinemaHero.scss';

/** Share of the hero's height that has to scroll by before its text is gone. */
const FADE_DISTANCE = 0.7;

const getPosition = (item: BaseItemDto) => item.UserData?.PlaybackPositionTicks || 0;

const getMeta = (item: BaseItemDto) => {
    if (item.Type === BaseItemKind.Episode) {
        const number = item.ParentIndexNumber != null && item.IndexNumber != null ?
            `S${item.ParentIndexNumber}:E${item.IndexNumber}` : undefined;
        return [ number, item.Name ].filter(Boolean).join(' - ');
    }
    return [ item.ProductionYear, item.Genres?.[0] ].filter(Boolean).join(', ');
};

const HeroDot: FC<{ item: BaseItemDto, index: number, isActive: boolean, onSelect: (index: number) => void }> = ({
    item, index, isActive, onSelect
}) => {
    const onClick = useCallback(() => onSelect(index), [ index, onSelect ]);
    return (
        <button
            type='button'
            className={classNames('cinemaHero-dot', { 'is-active': isActive })}
            aria-label={item.SeriesName || item.Name || ''}
            aria-current={isActive}
            onClick={onClick}
        >
            <span />
        </button>
    );
};

/** One big picture at the top of the home screen. The rows below slide over it while scrolling. */
const CinemaHero: FC = () => {
    const { __legacyApiClient__: apiClient } = useApi();
    const { data: items } = useHeroItems();
    const [ selectedId, setSelectedId ] = useState<string>();
    const ref = useRef<HTMLElement>(null);

    const index = Math.max(0, items?.findIndex(i => i.Id === selectedId) ?? 0);
    const item = items?.[index];

    const onSelect = useCallback((i: number) => setSelectedId(items?.[i]?.Id), [ items ]);

    const imageUrl = useMemo(() => (
        item && apiClient ? getItemBackdropImageUrl(apiClient, item, {
            maxWidth: Math.min(2560, Math.round(Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1)))
        }) : undefined
    ), [ apiClient, item ]);

    const onPlay = useCallback(() => {
        if (!item) return;
        playbackManager.play({
            items: [ item ],
            startPositionTicks: getPosition(item)
        }).catch((err: unknown) => {
            console.error('[CinemaHero] failed to start playback', err);
        });
    }, [ item ]);

    const onWatchTogether = useCallback(() => {
        if (!item?.Id || !item.ServerId) return;
        watchTogether.openPanel({
            id: item.Id,
            name: item.SeriesName || item.Name || '',
            serverId: item.ServerId,
            startPositionTicks: getPosition(item)
        });
    }, [ item ]);

    const hasItem = !!item;
    useEffect(() => {
        const elem = ref.current;
        if (!hasItem || !elem) return;

        let frame = 0;
        const update = () => {
            frame = 0;
            // No height yet while the page is hidden or its styles are still loading
            const distance = elem.offsetHeight * FADE_DISTANCE;
            const progress = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
            elem.style.setProperty('--hero-progress', progress.toFixed(3));
            elem.classList.toggle('is-covered', progress === 1);
        };
        const onScroll = () => {
            frame = frame || requestAnimationFrame(update);
        };

        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, [ hasItem ]);

    if (!items || !item) return null;

    return (
        <section ref={ref} className='cinemaHero' aria-label={globalize.translate('HeaderFeatured')}>
            {imageUrl && (
                <img key={imageUrl} className='cinemaHero-image' src={imageUrl} alt='' />
            )}
            <div className='cinemaHero-shade' />
            <div className='cinemaHero-content padded-left padded-right'>
                <h1 className='cinemaHero-title'>{item.SeriesName || item.Name}</h1>
                <p className='cinemaHero-meta'>{getMeta(item)}</p>
                {item.Overview && <p className='cinemaHero-overview'>{item.Overview}</p>}
                <div className='cinemaHero-buttons focuscontainer-x'>
                    <button type='button' className='cinemaButton cinemaButton-primary' onClick={onPlay}>
                        <span className='material-icons play_arrow' aria-hidden='true' />
                        {globalize.translate(getPosition(item) > 0 ? 'ButtonResume' : 'Play')}
                    </button>
                    <button type='button' className='cinemaButton cinemaButton-together' onClick={onWatchTogether}>
                        <BrandMark kind='together' size='2rem' />
                        {globalize.translate('WatchTogether')}
                    </button>
                    <Link
                        className='cinemaButton cinemaButton-info'
                        to={`/details?id=${item.Id}&serverId=${item.ServerId}`}
                        aria-label={globalize.translate('ButtonInfo')}
                    >
                        <span className='material-icons info_outline' aria-hidden='true' />
                        <span>{globalize.translate('ButtonInfo')}</span>
                    </Link>
                </div>
            </div>
            {items.length > 1 && (
                <div className='cinemaHero-dots focuscontainer-x'>
                    {items.map((dotItem, i) => (
                        <HeroDot
                            key={dotItem.Id}
                            item={dotItem}
                            index={i}
                            isActive={i === index}
                            onSelect={onSelect}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};

export default CinemaHero;
