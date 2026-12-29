import type { Api } from '@jellyfin/sdk/lib/api';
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
import React, { type ChangeEvent, type ClipboardEvent, type FC, type FormEvent, useCallback, useEffect, useRef, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { queryClient } from 'utils/query/queryClient';

import { findAddresses } from './address';
import { checkLink } from './checkLink';
import { findMeant, isName } from './names';
import NotInLibrary from './NotInLibrary';
import { type CheckedLink, getProblem, type LinkProblem } from './types';

const MIN_SEARCH = 2;
const MAX_HITS = 5;

/** On a phone the keyboard would cover half of the window, and there Paste is one tap. */
const hasKeyboard = () => !window.matchMedia('(pointer: coarse)').matches;

/** The address alone, when there is one with words around it. */
const tidy = (text: string) => {
    const found = findAddresses(text);
    return found.length === 1 ? found[0] : text.trim().replace(/\s+/g, ' ');
};

const getFilmName = ({ Name, ProductionYear, SeriesName }: BaseItemDto) => {
    if (SeriesName) return `${SeriesName}: ${Name}`;
    return ProductionYear ? `${Name} (${ProductionYear})` : Name;
};

const getFilmsQuery = (search: string, api?: Api, userId?: string, isWhole?: boolean) => ({
    queryKey: [ 'WatchTogether', 'Films', userId, search, !!isWhole ],
    queryFn: async ({ signal }: { signal: AbortSignal }) => (await getLibraryApi(api!).getItems({
        userId,
        searchTerm: search,
        includeItemTypes: isWhole ?
            [ BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Video ] :
            [ BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Episode, BaseItemKind.Video ],
        sortBy: [ ItemSortBy.SortName ],
        recursive: true,
        limit: MAX_HITS
    }, { signal })).data.Items ?? []
});

const FilmHit: FC<{ item: BaseItemDto, isBusy: boolean, isWhole?: boolean, onAdd: (item: BaseItemDto) => void }> = ({ item, isBusy, isWhole, onAdd }) => {
    const onClick = useCallback(() => onAdd(item), [ item, onAdd ]);
    return (
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{getFilmName(item)}</Typography>
                {item.Type === BaseItemKind.Series && !isWhole && (
                    <Typography variant='body2' sx={{ color: 'text.secondary' }}>{globalize.translate('WatchLinkNextEpisode')}</Typography>
                )}
            </Box>
            <Button variant='outlined' disabled={isBusy} onClick={onClick} sx={{ flexShrink: 0, minHeight: 44 }}>{globalize.translate('WatchLinkAdd')}</Button>
        </Stack>
    );
};

const getProblemText = (problem: LinkProblem | 'NotAdded' | 'Several') => {
    if (problem === 'NotAdded') return globalize.translate('WatchTogetherFailed');
    return globalize.translate(problem === 'Several' ? 'WatchLinkSeveral' : `WatchLinkProblem${problem}`);
};

interface WatchLinkFormProps {
    /** Gets an address that plays here. */
    onLink: (link: CheckedLink) => Promise<void> | void
    /** Where films from the library can be added as well. */
    onFilm?: (item: BaseItemDto) => Promise<void>
    /** Takes a series as a whole, so its episodes are not in the list. */
    hasWholeSeries?: boolean
    /** Whoever opened it wants to write into it. */
    isWanted?: boolean
    /** What is in it already. */
    first?: string
}

/** A field for an address. Tries it here first, so that nobody in the group gets something that can't play. */
const WatchLinkForm: FC<WatchLinkFormProps> = ({ onLink, onFilm, hasWholeSeries, isWanted, first }) => {
    const { api, user } = useApi();
    const [ text, setText ] = useState(() => (first ? tidy(first) : ''));
    const [ isBusy, setIsBusy ] = useState(false);
    const [ problem, setProblem ] = useState<LinkProblem | 'NotAdded' | 'Several'>();
    const place = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const search = onFilm && !findAddresses(text).length && isName(text) ? text.trim() : '';
    const { data: films } = useQuery({ ...getFilmsQuery(search, api, user?.Id, hasWholeSeries), enabled: !!api && !!user && search.length >= MIN_SEARCH });

    useEffect(() => {
        if (isWanted && hasKeyboard()) input.current?.focus();
    }, [ isWanted ]);

    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setText(e.target.value);
        setProblem(undefined);
    }, []);
    const onPaste = useCallback(() => {
        // eslint-disable-next-line compat/compat -- the button is only there with it
        navigator.clipboard.readText().then(pasted => {
            setText(tidy(pasted));
            setProblem(undefined);
        }).catch(() => { /* they said no, the field is still there */ });
    }, []);
    const onPasteInto = useCallback((e: ClipboardEvent) => {
        const pasted = e.clipboardData.getData('text');
        // The field would leave out the line breaks and glue the words to the address
        if (!/[\r\n]/.test(pasted.trim())) return;
        e.preventDefault();
        setText(tidy(pasted));
        setProblem(undefined);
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
        if (search) {
            // Whoever is quick presses Enter before the list is there
            queryClient.fetchQuery(getFilmsQuery(search, api, user?.Id, hasWholeSeries)).then(found => {
                const film = findMeant(found, search);
                if (film) return run(() => onFilm!(film));
                if (found.length) setProblem('Several');
            }).catch((err: unknown) => {
                console.error('[WatchLinkForm] could not look for it', err);
                setProblem('NotAdded');
            });
            return;
        }
        const checked = checkLink(text, place.current);
        void run(async () => onLink(await checked));
    }, [ api, hasWholeSeries, isBusy, onFilm, onLink, run, search, text, user?.Id ]);
    const onAddFilm = useCallback((item: BaseItemDto) => {
        void run(() => onFilm!(item));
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
                onPaste={onPasteInto}
                inputRef={input}
                disabled={isBusy}
                autoComplete='off'
                helperText={globalize.translate('WatchLinkHelp')}
                slotProps={{ htmlInput: { 'data-takes-letters': true, inputMode: onFilm ? 'text' : 'url', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } }}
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
            {problem && <Alert severity={problem === 'Several' ? 'info' : 'error'}>{getProblemText(problem)}</Alert>}
            {/* Video sites want to be seen while they play */}
            <Box ref={place} sx={{ position: 'relative', overflow: 'hidden', width: '100%', height: isBusy ? 200 : 0, borderRadius: 2, bgcolor: '#000' }} />
            {!isBusy && !!search && films?.length === 0 && <NotInLibrary name={search} />}
            {!isBusy && films?.map(item => <FilmHit key={item.Id} item={item} isBusy={isBusy} isWhole={hasWholeSeries} onAdd={onAddFilm} />)}
        </Stack>
    );
};

export default WatchLinkForm;
