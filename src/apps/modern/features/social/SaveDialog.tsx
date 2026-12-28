import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import { createList, isInList, saveToList, useLists } from './api';
import ListForm from './ListForm';
import { closeSaveDialog, getItemToSave, subscribeToSaveDialog } from './saveStore';
import type { SaveableItem, SavedList } from './types';
import { getListName } from './utils';

interface ListRowProps {
    list: SavedList
    item: SaveableItem
    onError: () => void
}

const ListRow: FC<ListRowProps> = ({ list, item, onError }) => {
    const { api, user } = useApi();
    // Shows the new state at once, the answer of the server comes a moment later
    const [ wanted, setWanted ] = useState<boolean>();
    const isIn = wanted ?? isInList(list, item);

    const onClick = useCallback(() => {
        if (!api) return;
        setWanted(!isIn);
        saveToList(api, list.Id, item, !isIn).catch((err: unknown) => {
            console.error('[SaveDialog] could not change the list', err);
            onError();
        }).finally(() => setWanted(undefined));
    }, [ api, isIn, item, list.Id, onError ]);

    return (
        <ButtonBase
            role='checkbox'
            aria-checked={isIn}
            onClick={onClick}
            disabled={wanted !== undefined}
            sx={{ justifyContent: 'space-between', gap: 1.5, width: '100%', minHeight: 52, px: 1, borderRadius: 2, textAlign: 'left', font: 'inherit' }}
        >
            <Typography sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>{getListName(list, user?.Id)}</Typography>
            <Checkbox checked={isIn} tabIndex={-1} disableRipple slotProps={{ input: { 'aria-hidden': true } }} />
        </ButtonBase>
    );
};

const OpenDialog: FC<{ item: SaveableItem }> = ({ item }) => {
    const { api } = useApi();
    const { data } = useLists();
    // The server puts the list that changed first. The rows stay where they are, or a second press changes another list
    const order = useRef<string[]>([]);
    const lists = useMemo(() => {
        for (const { Id } of data ?? []) if (!order.current.includes(Id)) order.current.push(Id);
        return data && order.current.flatMap(id => data.find(list => list.Id === id) ?? []);
    }, [ data ]);
    const [ isMaking, setIsMaking ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);

    const onError = useCallback(() => setHasFailed(true), []);
    const onMake = useCallback(() => setIsMaking(true), []);
    const onBack = useCallback(() => setIsMaking(false), []);
    useBackToClose(true, closeSaveDialog);
    useBackToClose(isMaking && !!lists?.length, onBack);
    const onSave = useCallback(async (name: string, userIds: string[]) => {
        if (!api) return;
        setHasFailed(false);
        try {
            const list = await createList(api, name, userIds);
            await saveToList(api, list.Id, item, true);
            setIsMaking(false);
        } catch (err) {
            console.error('[SaveDialog] could not make a list', err);
            setHasFailed(true);
        }
    }, [ api, item ]);

    const isForm = isMaking || (!!lists && !lists.length);

    return (
        <Dialog open onClose={closeSaveDialog} fullWidth maxWidth='xs' aria-labelledby='save-dialog-title' sx={{ zIndex: 1300 }}>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center', pl: 3, pr: 1, pt: 1.5 }}>
                <Typography id='save-dialog-title' variant='h2' sx={{ flexGrow: 1, fontSize: '1.25rem', fontWeight: 700, overflowWrap: 'anywhere' }}>
                    {globalize.translate(isForm ? 'ListNew' : 'ListSaveItem', item.name)}
                </Typography>
                <IconButton onClick={closeSaveDialog} aria-label={globalize.translate('ButtonClose')} sx={{ width: 44, height: 44 }}><Close /></IconButton>
            </Stack>
            <DialogContent>
                {hasFailed && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('SocialFailed')}</Alert>}
                {isForm && <ListForm buttonText={globalize.translate('ListMakeAndSave')} onSave={onSave} />}
                {!isForm && lists && (
                    <Stack sx={{ mx: -1 }}>
                        {lists.map(list => <ListRow key={list.Id} list={list} item={item} onError={onError} />)}
                        <Button variant='text' color='inherit' startIcon={<Add />} onClick={onMake} sx={{ mt: 1, minHeight: 48, justifyContent: 'flex-start', px: 1, textTransform: 'none' }}>
                            {globalize.translate('ListNew')}
                        </Button>
                    </Stack>
                )}
            </DialogContent>
        </Dialog>
    );
};

const SaveDialog: FC = () => {
    const item = useSyncExternalStore(subscribeToSaveDialog, getItemToSave);
    return item && <OpenDialog key={item.id ?? `${item.wish?.Kind}${item.wish?.ExternalId}`} item={item} />;
};

export default SaveDialog;
