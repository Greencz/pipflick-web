import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';
import LinkIcon from '@mui/icons-material/Link';
import React, { type FC, useCallback } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

/** The poster of a title, or its name where it has none. */
export const Cover: FC<{ item?: BaseItemDto, name: string, isLink?: boolean }> = ({ item, name, isLink }) => {
    const { api } = useApi();
    const tag = item?.ImageTags?.Primary;
    return (
        <span className='chooseCover'>
            {api && tag && <img src={getImageApi(api).getItemImageUrlById(item.Id!, 'Primary', { fillWidth: 240, quality: 90, tag })} alt='' loading='lazy' />}
            {!tag && (isLink ? <LinkIcon aria-hidden /> : <span aria-hidden>{name.slice(0, 24)}</span>)}
        </span>
    );
};

/** Something this user could suggest. One press does it. */
export const IdeaTile: FC<{ item: BaseItemDto, isBusy: boolean, onSuggest: (id: string, name: string) => void }> = ({ item, isBusy, onSuggest }) => {
    const name = item.Name ?? '';
    const onClick = useCallback(() => onSuggest(item.Id!, name), [ item.Id, name, onSuggest ]);
    return (
        <li>
            <button type='button' className='ideaTile' disabled={isBusy} onClick={onClick} aria-label={globalize.translate('ChooseThis', name)}>
                <Cover item={item} name={name} />
                <span className='ideaTile-name'>{name}</span>
            </button>
        </li>
    );
};
