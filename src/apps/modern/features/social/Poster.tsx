import type { Api } from '@jellyfin/sdk/lib/api';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';
import React, { type FC } from 'react';
import { Link } from 'react-router-dom';

import { useApi } from 'hooks/useApi';

import './social.scss';

export const getPosterUrl = (api: Api | undefined, { Id, ImageTags }: BaseItemDto) => {
    const tag = ImageTags?.Primary;
    return api && Id && tag ? getImageApi(api).getItemImageUrlById(Id, 'Primary', { fillWidth: 300, quality: 90, tag }) : undefined;
};

/** A film or series as its poster, which leads to its page. */
const Poster: FC<{ item: BaseItemDto }> = ({ item }) => {
    const { api } = useApi();
    const image = getPosterUrl(api, item);

    return (
        <Link className='poster' to={`/details?id=${item.Id}&serverId=${item.ServerId}`}>
            <span className='poster-image'>
                {image ? <img src={image} alt='' loading='lazy' /> : <span className='poster-name' aria-hidden>{item.Name}</span>}
            </span>
            <span className='poster-title'>{item.Name}</span>
            {item.ProductionYear && <span className='poster-year'>{item.ProductionYear}</span>}
        </Link>
    );
};

export default Poster;
