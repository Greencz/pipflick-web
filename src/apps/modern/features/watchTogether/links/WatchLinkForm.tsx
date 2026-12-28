import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import ContentPaste from '@mui/icons-material/ContentPaste';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useRef, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { looksLikeAddress } from './address';
import { checkLink } from './checkLink';
import { type CheckedLink, getProblem, type LinkProblem } from './types';

const MIN_SEARCH = 2;
const MAX_HITS = 5;

const getFilmName = ({ Name, ProductionYear, SeriesName }: BaseItemDto) => {
    if (SeriesName) return `${SeriesName}: ${Name}`;
    return ProductionYear ? `${Name} (${ProductionYear})` : Name;
};

const useFilms = (search: string) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'WatchTogether', 'Films', user?.Id, search ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getItems({
            userId: user!.Id,
            searchTerm: search,
            includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Episode, BaseItemKind.Video ],
            sortBy: [ ItemSortBy.SortName ],
            recursive: true,
            limit: MAX_HITS
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user && search.length >= MIN_SEARCH
    });
};

const FilmHit: FC<{ item: BaseItemDto, isBusy: boolean, onAdd: (id: string) => void }> = ({ item, isBusy, onAdd }) => {
    const onClick = useCallback(() => onAdd(item.Id!), [ item.Id, onAdd ]);
    return (
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
            <Typography sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{getFilmName(item)}</Typography>
            <Button variant='outlined' disabled={isBusy} onClick={onClick} sx={{ flexShrink: 0, minHeight: 44 }}>{globalize.translate('WatchLinkAdd')}</Button>
        </Stack>
    );
};

interface WatchLinkFormProps {
    /** Gets an address that plays here. */
    onLink: (link: CheckedLink) => Promise<void> | void
    /** Where films from the library can be added as well. */
    onFilm?: (id: string) => Promise<void>
}

/** A field for an address. Tries it here first, so that nobody in the group gets something that can't play. */
const WatchLinkForm: FC<WatchLinkFormProps> = ({ onLink, onFilm }) => {
    const [ text, setText ] = useState('');
    const [ isBusy, setIsBusy ] = useState(false);
    const [ problem, setProblem ] = useState<LinkProblem | 'NotAdded'>();
    const place = useRef<HTMLDivElement>(null);
    const search = onFilm && !looksLikeAddress(text) ? text.trim() : '';
    const { data: films } = useFilms(search);

    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setText(e.target.value);
        setProblem(undefined);
    }, []);
    const onPaste = useCallback(() => {
        // eslint-disable-next-line compat/compat -- the button is only there with it
        navigator.clipboard.readText().then(pasted => {
            setText(pasted.trim());
            setProblem(undefined);
        }).catch(() => { /* they said no, the field is still there */ });
    }, []);

    const run = useCallback(async (action: () => Promise<void>) => {
        setIsBusy(true);
        setProblem(undefined);
        try {
            await action();
            setText('');
        } catch (err) {
            const found = getProblem(err);
            if (!found) console.error('[WatchLinkForm] could not add', err);
            setProblem(found ?? 'NotAdded');
        } finally {
            setIsBusy(false);
        }
    }, []);
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        if (isBusy || !text.trim() || !place.current) return;
        const checked = checkLink(text, place.current);
        void run(async () => onLink(await checked));
    }, [ isBusy, onLink, run, text ]);
    const onAddFilm = useCallback((id: string) => {
        void run(() => onFilm!(id));
    }, [ onFilm, run ]);

    // Only where the page came over https
    // eslint-disable-next-line compat/compat -- checked here
    const canPaste = !!navigator.clipboard?.readText;

    return (
        <Stack component='form' spacing={1.5} onSubmit={onSubmit} noValidate>
            <TextField
                fullWidth
                label={globalize.translate(onFilm ? 'WatchLinkAddressOrFilm' : 'WatchLinkAddress')}
                placeholder='https://'
                value={text}
                onChange={onChange}
                disabled={isBusy}
                autoComplete='off'
                helperText={globalize.translate('WatchLinkHelp')}
                slotProps={{ htmlInput: { inputMode: 'url', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } }}
            />
            <Stack direction='row' spacing={1}>
                {canPaste && (
                    <Button variant='outlined' size='large' startIcon={<ContentPaste />} onClick={onPaste} disabled={isBusy} sx={{ minHeight: 48 }}>
                        {globalize.translate('WatchLinkPaste')}
                    </Button>
                )}
                <Button type='submit' variant='contained' size='large' disabled={isBusy || !text.trim()} sx={{ flexGrow: 1, minHeight: 48 }}>
                    {globalize.translate(isBusy ? 'WatchLinkTrying' : 'WatchLinkAdd')}
                </Button>
            </Stack>
            {problem && <Alert severity='error'>{globalize.translate(problem === 'NotAdded' ? 'WatchTogetherFailed' : `WatchLinkProblem${problem}`)}</Alert>}
            {/* Video sites want to be seen while they play */}
            <Box ref={place} sx={{ position: 'relative', overflow: 'hidden', width: '100%', height: isBusy ? 200 : 0, borderRadius: 2, bgcolor: '#000' }} />
            {!isBusy && films?.map(item => <FilmHit key={item.Id} item={item} isBusy={isBusy} onAdd={onAddFilm} />)}
        </Stack>
    );
};

export default WatchLinkForm;
