import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import { addFriend, removeFriend, usePeople } from 'apps/modern/features/social/api';
import type { FriendState, Person } from 'apps/modern/features/social/types';
import PersonDot from 'apps/modern/features/watchTogether/PersonDot';
import EmptyState from 'components/EmptyState';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import 'apps/modern/features/social/social.scss';

const SECTIONS: { state: FriendState, title: string }[] = [
    { state: 'AskedYou', title: 'FriendsAskedYou' },
    { state: 'Friend', title: 'Friends' },
    { state: 'YouAsked', title: 'FriendsYouAsked' },
    { state: 'None', title: 'FriendsOthers' }
];

const REMOVE_TEXTS: Record<Exclude<FriendState, 'None'>, string> = {
    AskedYou: 'FriendDecline',
    YouAsked: 'FriendTakeBack',
    Friend: 'FriendRemove'
};

const PersonRow: FC<{ person: Person, onError: () => void }> = ({ person, onError }) => {
    const { api } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);
    const [ isSure, setIsSure ] = useState(false);

    const run = useCallback((action: typeof addFriend) => {
        if (!api) return;
        setIsBusy(true);
        action(api, person.Id).catch((err: unknown) => {
            console.error('[Friends] did not work', err);
            onError();
        }).finally(() => {
            setIsBusy(false);
            setIsSure(false);
        });
    }, [ api, onError, person.Id ]);
    const onAdd = useCallback(() => run(addFriend), [ run ]);
    const onRemove = useCallback(() => {
        if (person.State === 'Friend' && !isSure) setIsSure(true);
        else run(removeFriend);
    }, [ isSure, person.State, run ]);

    return (
        <Stack component='li' direction='row' spacing={1.5} sx={{ alignItems: 'center', minHeight: 64 }}>
            <PersonDot name={person.Name} size={40} />
            <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography noWrap>{person.Name}</Typography>
                {person.IsOnline && <Typography variant='body2' sx={{ color: 'success.light' }}>{globalize.translate('WatchTogetherOnline')}</Typography>}
            </Stack>
            {(person.State === 'None' || person.State === 'AskedYou') && (
                <Button variant={person.State === 'None' ? 'outlined' : 'contained'} disabled={isBusy} onClick={onAdd} sx={{ minHeight: 44, flexShrink: 0 }}>
                    {globalize.translate(person.State === 'None' ? 'FriendAdd' : 'FriendAccept')}
                </Button>
            )}
            {person.State !== 'None' && (
                <Button variant='text' color='inherit' disabled={isBusy} onClick={onRemove} sx={{ minHeight: 44, flexShrink: 0, opacity: isSure ? 1 : 0.75 }}>
                    {globalize.translate(isSure ? 'FriendRemoveSure' : REMOVE_TEXTS[person.State])}
                </Button>
            )}
        </Stack>
    );
};

interface SectionProps {
    state: FriendState
    title: string
    people?: Person[]
    onError: () => void
}

const Section: FC<SectionProps> = ({ state, title, people, onError }) => {
    const some = people?.filter(i => i.State === state);
    if (!some?.length) return null;
    return (
        <Stack component='section' sx={{ mb: 4 }}>
            <Typography variant='h2' sx={{ mb: 0.5, fontSize: '1.1rem', color: 'text.secondary' }}>{globalize.translate(title)}</Typography>
            <Stack component='ul' sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {some.map(person => <PersonRow key={person.Id} person={person} onError={onError} />)}
            </Stack>
        </Stack>
    );
};

const Friends: FC = () => {
    const { data: people } = usePeople();
    const [ hasFailed, setHasFailed ] = useState(false);
    const onError = useCallback(() => setHasFailed(true), []);

    return (
        <Page id='friendsPage' className='mainAnimatedPage libraryPage' title={globalize.translate('Friends')} isBackButtonEnabled>
            <div className='socialPage' style={{ maxWidth: '40em' }}>
                <Typography variant='h1' sx={{ mb: 1, fontSize: '1.75rem', fontWeight: 700 }}>{globalize.translate('Friends')}</Typography>
                <Typography sx={{ mb: 3, color: 'text.secondary' }}>{globalize.translate('FriendsHelp')}</Typography>
                {hasFailed && <Alert severity='error' sx={{ mb: 2 }}>{globalize.translate('SocialFailed')}</Alert>}
                {!people && <LoadingComponent />}
                {people && !people.length && <EmptyState kind='together'><p>{globalize.translate('FriendsNobody')}</p></EmptyState>}
                {SECTIONS.map(section => <Section key={section.state} {...section} people={people} onError={onError} />)}
            </div>
        </Page>
    );
};

export default Friends;
