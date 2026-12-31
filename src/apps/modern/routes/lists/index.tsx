import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import Tune from '@mui/icons-material/Tune';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

import { useRequests } from 'apps/modern/features/requests/api';
import AskDialog from 'apps/modern/features/requests/AskDialog';
import LiveCover, { hasCover } from 'apps/modern/features/requests/LiveCover';
import MediaPoster from 'apps/modern/features/requests/MediaPoster';
import type { FoundMedia, MediaTitle } from 'apps/modern/features/requests/types';
import { describeWish, getFoundText } from 'apps/modern/features/requests/utils';
import { createList, deleteList, setInList, setWishInList, updateList, useItems, useLists } from 'apps/modern/features/social/api';
import AddToList from 'apps/modern/features/social/AddToList';
import ListForm from 'apps/modern/features/social/ListForm';
import Poster from 'apps/modern/features/social/Poster';
import type { SavedList } from 'apps/modern/features/social/types';
import { getListName } from 'apps/modern/features/social/utils';
import { listNames } from 'apps/modern/features/watchTogether/utils';
import EmptyState from 'components/EmptyState';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

/** How many of a list to show before it is opened. */
const PREVIEW = 8;

const TAKE_OUT = { position: 'absolute', top: 4, right: 4, width: 44, height: 44, bgcolor: 'rgba(0, 0, 0, 0.65)', color: '#fff', '&:hover': { bgcolor: '#000' } } as const;

interface WishProps {
    wish: FoundMedia
    onOpen: (media: FoundMedia) => void
    onRemove?: (wish: MediaTitle) => void
}

/** A title that is not here yet. It can be asked for from here. */
const Wish: FC<WishProps> = ({ wish, onOpen, onRemove }) => {
    const onClick = useCallback(() => onOpen(wish), [ onOpen, wish ]);
    const onTakeOut = useCallback(() => onRemove?.(wish), [ onRemove, wish ]);
    return (
        <li>
            <ButtonBase className='poster' onClick={onClick} sx={{ display: 'block', width: '100%', textAlign: 'left', font: 'inherit', borderRadius: 2 }}>
                <span className={hasCover(wish) ? 'poster-place' : 'wishPoster'}>
                    <MediaPoster title={wish.Title} url={wish.PosterUrl} />
                    {hasCover(wish) && <LiveCover media={wish} />}
                </span>
                <span className='poster-title'>{wish.Title}</span>
                {wish.Year && <span className='poster-year'>{wish.Year}</span>}
                <span className='poster-state'>{getFoundText(wish) || globalize.translate('ListWish')}</span>
            </ButtonBase>
            {onRemove && <IconButton onClick={onTakeOut} aria-label={globalize.translate('ListTakeOut', wish.Title)} title={globalize.translate('ListTakeOut', wish.Title)} sx={TAKE_OUT}><Close /></IconButton>}
        </li>
    );
};

interface ItemsProps {
    ids: string[]
    wishes: MediaTitle[]
    onRemove?: (id: string) => void
    onRemoveWish?: (wish: MediaTitle) => void
}

const Items: FC<ItemsProps> = ({ ids, wishes, onRemove, onRemoveWish }) => {
    const { user } = useApi();
    const { data: items } = useItems(ids);
    const { data: requests } = useRequests(true);
    const [ open, setOpen ] = useState<FoundMedia>();
    const onClose = useCallback(() => setOpen(undefined), []);
    if (!items && ids.length) return <LoadingComponent />;
    return (
        <>
            <ul className='posterGrid' data-tv-rows>
                {items?.map(item => (
                    <li key={item.Id}>
                        <Poster item={item} />
                        {onRemove && (
                            <IconButton
                                // eslint-disable-next-line react/jsx-no-bind
                                onClick={() => onRemove(item.Id!)}
                                aria-label={globalize.translate('ListTakeOut', item.Name)}
                                title={globalize.translate('ListTakeOut', item.Name)}
                                sx={TAKE_OUT}
                            >
                                <Close />
                            </IconButton>
                        )}
                    </li>
                ))}
                {wishes.map(wish => <Wish key={`${wish.Kind}${wish.ExternalId}`} wish={describeWish(wish, requests?.Items, user?.Id)} onOpen={setOpen} onRemove={onRemoveWish} />)}
            </ul>
            {open && <AskDialog media={open} onClose={onClose} />}
        </>
    );
};

const OneList: FC<{ list: SavedList }> = ({ list }) => {
    const { api, user } = useApi();
    const navigate = useNavigate();
    const [ isEditing, setIsEditing ] = useState(false);
    const [ isSure, setIsSure ] = useState(false);
    const [ isAdding, setIsAdding ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    const run = useCallback(async (action: () => Promise<void>) => {
        setHasFailed(false);
        try {
            await action();
        } catch (err) {
            console.error('[Lists] did not work', err);
            setHasFailed(true);
        }
    }, []);

    const onAdd = useCallback(() => setIsAdding(true), []);
    const onAdded = useCallback(() => setIsAdding(false), []);
    const onEdit = useCallback(() => setIsEditing(i => !i), []);
    const onSave = useCallback((name: string, userIds: string[]) => run(async () => {
        await updateList(api!, list.Id, name, userIds);
        setIsEditing(false);
    }), [ api, list.Id, run ]);
    const onDelete = useCallback(() => {
        if (!isSure) {
            setIsSure(true);
            return;
        }
        void run(async () => {
            await deleteList(api!, list.Id);
            navigate('/lists', { replace: true });
        });
    }, [ api, isSure, list.Id, navigate, run ]);
    const onRemove = useCallback((id: string) => {
        void run(() => setInList(api!, list.Id, id, false));
    }, [ api, list.Id, run ]);

    const onRemoveWish = useCallback((wish: MediaTitle) => {
        void run(() => setWishInList(api!, list.Id, wish, false));
    }, [ api, list.Id, run ]);

    const others = list.Members.filter(i => i.UserId !== user?.Id).map(i => i.Name);
    const isEmpty = !list.ItemIds.length && !list.Wishes.length;
    let deleteText = list.IsOwner ? 'ListDelete' : 'ListLeave';
    if (isSure) deleteText = list.IsOwner ? 'ListDeleteSure' : 'ListLeaveSure';

    return (
        <>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center', mb: 3 }}>
                <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography variant='h1' sx={{ fontSize: '1.75rem', fontWeight: 700, overflowWrap: 'anywhere' }}>{getListName(list, user?.Id)}</Typography>
                    {list.Name && others.length > 0 && <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('ListWith', listNames(others))}</Typography>}
                </Stack>
                {!isEmpty && <Button variant='contained' startIcon={<Add />} onClick={onAdd} sx={{ flexShrink: 0, minHeight: 44 }}>{globalize.translate('Add')}</Button>}
                <IconButton onClick={onEdit} aria-label={globalize.translate('Settings')} aria-expanded={isEditing} sx={{ width: 48, height: 48 }}><Tune /></IconButton>
            </Stack>
            {hasFailed && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('SocialFailed')}</Alert>}
            {isEditing && (
                <Stack spacing={2} sx={{ maxWidth: 440, mb: 4 }}>
                    {list.IsOwner && <ListForm list={list} buttonText={globalize.translate('Save')} onSave={onSave} />}
                    <Button color='error' variant={isSure ? 'contained' : 'text'} onClick={onDelete} sx={{ minHeight: 48, ...(isSure ? {} : { color: '#ff9a92' }) }}>
                        {globalize.translate(deleteText)}
                    </Button>
                </Stack>
            )}
            {isEmpty ? (
                <EmptyState kind={others.length ? 'together' : 'alone'} title={globalize.translate('ListEmptyTitle')}>
                    <p>{globalize.translate('ListEmpty')}</p>
                    <Button variant='contained' startIcon={<Add />} onClick={onAdd} sx={{ minHeight: 48, px: 4 }}>{globalize.translate('ListAdd')}</Button>
                </EmptyState>
            ) : <Items ids={list.ItemIds} wishes={list.Wishes} onRemove={isEditing ? onRemove : undefined} onRemoveWish={isEditing ? onRemoveWish : undefined} />}
            {isAdding && <AddToList list={list} onClose={onAdded} />}
        </>
    );
};

const AllLists: FC<{ lists: SavedList[] }> = ({ lists }) => {
    const { api, user } = useApi();
    const navigate = useNavigate();
    const [ isMaking, setIsMaking ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    const onMake = useCallback(() => {
        setHasFailed(false);
        setIsMaking(i => !i);
    }, []);
    const onCloseForm = useCallback(() => setIsMaking(false), []);
    useBackToClose(isMaking, onCloseForm);
    const onSave = useCallback(async (name: string, userIds: string[]) => {
        try {
            const list = await createList(api!, name, userIds);
            navigate(`/lists?id=${list.Id}`);
        } catch (err) {
            console.error('[Lists] could not make a list', err);
            setHasFailed(true);
        }
    }, [ api, navigate ]);

    return (
        <>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center', mb: 3 }}>
                <Typography variant='h1' sx={{ flexGrow: 1, fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('Lists')}</Typography>
                <Button variant='contained' startIcon={<Add />} onClick={onMake} sx={{ minHeight: 44 }}>{globalize.translate('ListNew')}</Button>
            </Stack>
            {!lists.length && <EmptyState kind='together' title={globalize.translate('ListsEmptyTitle')}><p>{globalize.translate('ListsHelp')}</p></EmptyState>}
            {lists.map(list => (
                <Stack key={list.Id} component='section' sx={{ mb: 5 }}>
                    <Typography variant='h2' sx={{ mb: 1.5, fontSize: '1.25rem', fontWeight: 700 }}>
                        <Link to={`/lists?id=${list.Id}`} style={{ color: 'inherit' }}>{getListName(list, user?.Id)}</Link>
                    </Typography>
                    {list.ItemIds.length || list.Wishes.length ? <Items ids={list.ItemIds.slice(0, PREVIEW)} wishes={list.Wishes.slice(0, Math.max(0, PREVIEW - list.ItemIds.length))} /> : <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('ListEmptyTitle')}</Typography>}
                </Stack>
            ))}
            <Dialog open={isMaking} onClose={onMake} fullWidth maxWidth='xs' aria-labelledby='new-list-title'>
                <DialogContent>
                    <Typography id='new-list-title' variant='h2' sx={{ mb: 2.5, fontSize: '1.25rem', fontWeight: 700 }}>{globalize.translate('ListNew')}</Typography>
                    {hasFailed && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('SocialFailed')}</Alert>}
                    <ListForm buttonText={globalize.translate('ListMake')} onSave={onSave} />
                </DialogContent>
            </Dialog>
        </>
    );
};

const Lists: FC = () => {
    const { data: lists } = useLists();
    const [ searchParams ] = useSearchParams();
    const id = searchParams.get('id');
    const list = useMemo(() => lists?.find(i => i.Id === id), [ id, lists ]);

    return (
        <Page id='listsPage' className='mainAnimatedPage libraryPage' title={globalize.translate('Lists')} isBackButtonEnabled>
            <div className='socialPage'>
                {!lists && <LoadingComponent />}
                {lists && !id && <AllLists lists={lists} />}
                {list && <OneList key={list.Id} list={list} />}
                {lists && id && !list && <Typography>{globalize.translate('ListGone')}</Typography>}
            </div>
        </Page>
    );
};

export default Lists;
