import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import React, { type FC, useCallback } from 'react';

import BrandMark from 'branding/BrandMark';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useWatchGroups } from './api';
import PersonDot from './PersonDot';
import { useWatchTogether } from './useWatchTogether';
import { getGroupName } from './utils';
import { watchTogether } from './watchTogether';

/** Opens the panel. Shows who you are with while connected. */
const WatchTogetherButton: FC = () => {
    const { user } = useApi();
    const { connectedId } = useWatchTogether();
    const { data: groups } = useWatchGroups();
    const onClick = useCallback(() => watchTogether.openPanel(), []);

    if (!user || user.Policy?.SyncPlayAccess === 'None') return null;

    const group = groups?.find(i => i.Id === connectedId);
    const label = group ? globalize.translate('WatchTogetherWith', getGroupName(group, user.Id)) : globalize.translate('WatchTogether');

    return (
        <Button
            color='inherit'
            onClick={onClick}
            aria-label={label}
            sx={{
                gap: 0.75,
                minWidth: 48,
                minHeight: 40,
                px: { xs: 1, sm: 1.5 },
                fontWeight: 700,
                whiteSpace: 'nowrap',
                color: '#fff',
                background: 'var(--pf-together)',
                '&:hover': { background: 'var(--pf-together)', filter: 'brightness(1.12)' }
            }}
        >
            {group ?
                group.Members.filter(member => member.UserId !== user.Id).slice(0, 3).map(member => (
                    <PersonDot key={member.UserId} name={member.Name} color={member.Color} size={26} isDimmed={!member.IsConnected} />
                )) :
                <BrandMark kind='together' size={32} />}
            {/* No room for the words in the bar of a phone, there they are on the home screen and the film page */}
            <Box component='span' sx={{ display: { xs: 'none', sm: 'inline' }, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</Box>
        </Button>
    );
};

export default WatchTogetherButton;
