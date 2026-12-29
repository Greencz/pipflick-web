import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useChannels } from 'apps/dashboard/features/users/api/useChannels';
import { useCreateUser } from 'apps/dashboard/features/users/api/useCreateUser';
import { useLibraryMediaFolders } from 'apps/dashboard/features/users/api/useLibraryMediaFolders';
import { type Access, findNameProblem, toCreateRequest } from 'apps/dashboard/features/users/utils/newUser';
import loading from 'components/loading/loading';
import Page from 'components/Page';
import toast from 'components/toast/toast';
import Button from 'elements/emby-button/Button';
import Input from 'elements/emby-input/Input';
import SectionTitleContainer from 'elements/SectionTitleContainer';
import { useUsers } from 'hooks/useUsers';
import globalize from 'lib/globalize';

interface AccessChoiceProps {
    /** For the class names of the checkboxes. */
    kind: 'Folder' | 'Channel'
    title: string
    allLabel: string
    allHelp?: string
    listHelp: string
    items: BaseItemDto[]
    access: Access
    onChange: (access: Access) => void
}

const AccessChoice: FC<AccessChoiceProps> = ({ kind, title, allLabel, allHelp, listHelp, items, access, onChange }) => {
    const onAllChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onChange({ ...access, hasAll: e.target.checked });
    }, [ access, onChange ]);
    const onItemChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        const { value, checked } = e.target;
        onChange({ ...access, ids: checked ? [ ...access.ids, value ] : access.ids.filter(id => id !== value) });
    }, [ access, onChange ]);

    return (
        <Stack sx={{ mb: 4 }}>
            <h2>{globalize.translate(title)}</h2>
            <FormControlLabel
                label={globalize.translate(allLabel)}
                sx={{ minHeight: 44 }}
                control={<Checkbox checked={access.hasAll} onChange={onAllChange} slotProps={{ input: { className: `chkEnableAll${kind}s` } }} />}
            />
            {access.hasAll ? (
                allHelp && <div className='fieldDescription'>{globalize.translate(allHelp)}</div>
            ) : (
                <>
                    <div className='fieldDescription'>{globalize.translate(listHelp)}</div>
                    {items.map(item => (
                        <FormControlLabel
                            key={item.Id}
                            label={item.Name}
                            sx={{ minHeight: 44 }}
                            control={<Checkbox value={item.Id} checked={access.ids.includes(item.Id!)} onChange={onItemChange} slotProps={{ input: { className: `chk${kind}` } }} />}
                        />
                    ))}
                </>
            )}
        </Stack>
    );
};

const UserNew = () => {
    const navigate = useNavigate();
    const { data: mediaFolders, isPending: isFoldersPending } = useLibraryMediaFolders();
    const { data: channels, isPending: isChannelsPending } = useChannels();
    const { data: users, refetch: refetchUsers } = useUsers();
    const createUser = useCreateUser();

    const [ name, setName ] = useState('');
    const [ password, setPassword ] = useState('');
    const [ folderAccess, setFolderAccess ] = useState<Access>({ hasAll: true, ids: [] });
    const [ channelAccess, setChannelAccess ] = useState<Access>({ hasAll: false, ids: [] });
    const [ nameProblem, setNameProblem ] = useState<string>();
    const [ isNotSaved, setIsNotSaved ] = useState(false);
    const [ isSaving, setIsSaving ] = useState(false);
    // The second press of a double click comes before the button is drawn as disabled
    const isSavingRef = useRef(false);
    const nameInput = useRef<HTMLInputElement>(null);

    const isLoading = isFoldersPending || isChannelsPending;
    useEffect(() => {
        if (isLoading || isSaving) loading.show();
        else loading.hide();
    }, [ isLoading, isSaving ]);
    useEffect(() => () => loading.hide(), []);

    const onNameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setName(e.target.value);
        setNameProblem(undefined);
    }, []);
    const onPasswordChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setPassword(e.target.value), []);
    const onCancel = useCallback(() => navigate(-1), [ navigate ]);

    const save = useCallback(async () => {
        const showProblem = (allUsers = users) => {
            const problem = findNameProblem(name, allUsers?.map(user => user.Name ?? '') ?? []);
            setNameProblem(problem && globalize.translate(problem, name));
            if (problem) nameInput.current?.focus();
            return !!problem;
        };

        setIsNotSaved(false);
        if (showProblem()) return;

        try {
            const { data: user } = await createUser.mutateAsync({ createUserByName: toCreateRequest(name, password, folderAccess, channelAccess) });
            navigate(`/dashboard/users/${user.Id}/profile`);
            toast(globalize.translate('UserAdded', user.Name ?? name));
        } catch (err) {
            console.error('[UserNew] failed to add the user', err);
            // Somebody else may have taken the name in the meantime
            const { data } = await refetchUsers();
            if (!showProblem(data)) setIsNotSaved(true);
        }
    }, [ channelAccess, createUser, folderAccess, name, navigate, password, refetchUsers, users ]);

    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        if (isSavingRef.current) return;
        isSavingRef.current = true;
        setIsSaving(true);
        void save().finally(() => {
            isSavingRef.current = false;
            setIsSaving(false);
        });
    }, [ save ]);

    return (
        <Page
            id='newUserPage'
            className='mainAnimatedPage type-interior'
        >
            <div className='content-primary'>
                <div className='verticalSection'>
                    <SectionTitleContainer
                        title={globalize.translate('HeaderAddUser')}
                    />
                </div>

                <form className='newUserProfileForm' onSubmit={onSubmit}>
                    <div className='inputContainer'>
                        <Input
                            ref={nameInput}
                            type='text'
                            id='txtUsername'
                            label={globalize.translate('LabelName')}
                            value={name}
                            onChange={onNameChange}
                            autoComplete='off'
                            aria-invalid={!!nameProblem}
                            aria-describedby='newUserNameHelp'
                            required
                        />
                        <div id='newUserNameHelp'>
                            {nameProblem ?
                                <Typography color='error.light' role='alert'>{nameProblem}</Typography> :
                                <div className='fieldDescription'>{globalize.translate('LabelUsernameAllowedCharactersHelp')}</div>}
                        </div>
                    </div>
                    <div className='inputContainer'>
                        <Input
                            type='password'
                            id='txtPassword'
                            label={globalize.translate('LabelPassword')}
                            value={password}
                            onChange={onPasswordChange}
                            autoComplete='new-password'
                        />
                    </div>
                    <AccessChoice
                        kind='Folder'
                        title='HeaderLibraryAccess'
                        allLabel='OptionEnableAccessToAllLibraries'
                        allHelp='UserAccessAllHelp'
                        listHelp='LibraryAccessHelp'
                        items={mediaFolders?.Items ?? []}
                        access={folderAccess}
                        onChange={setFolderAccess}
                    />
                    {!folderAccess.hasAll && !folderAccess.ids.length && (
                        <Typography color='warning' role='status' sx={{ mb: 3 }}>{globalize.translate('UserAccessNone')}</Typography>
                    )}
                    {!!channels?.Items?.length && (
                        <AccessChoice
                            kind='Channel'
                            title='HeaderChannelAccess'
                            allLabel='OptionEnableAccessToAllChannels'
                            listHelp='ChannelAccessHelp'
                            items={channels.Items}
                            access={channelAccess}
                            onChange={setChannelAccess}
                        />
                    )}
                    {isNotSaved && <Typography color='error.light' role='alert' sx={{ mb: 2 }}>{globalize.translate('UserNotSaved')}</Typography>}
                    <div>
                        <Button
                            type='submit'
                            className='raised button-submit block'
                            title={globalize.translate('Save')}
                            disabled={isSaving}
                        />
                        <Button
                            type='button'
                            id='btnCancel'
                            className='raised button-cancel block'
                            title={globalize.translate('ButtonCancel')}
                            onClick={onCancel}
                        />
                    </div>
                </form>
            </div>
        </Page>
    );
};

export default UserNew;
