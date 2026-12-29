import Add from '@mui/icons-material/Add';
import Check from '@mui/icons-material/Check';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import LanguagePicker from '../subtitles/LanguagePicker';
import { getLanguageName } from '../subtitles/languages';

/** The server does not take more. */
const MOST = 8;

interface LanguageChipProps {
    tag: string
    isOn: boolean
    onToggle: (tag: string) => void
}

const LanguageChip: FC<LanguageChipProps> = ({ tag, isOn, onToggle }) => {
    const onClick = useCallback(() => onToggle(tag), [ onToggle, tag ]);
    return (
        <Chip
            component='button'
            type='button'
            data-subtitle={tag}
            aria-pressed={isOn}
            icon={isOn ? <Check /> : undefined}
            label={getLanguageName(tag, globalize.getCurrentLocale() || 'en')}
            color={isOn ? 'primary' : 'default'}
            variant={isOn ? 'filled' : 'outlined'}
            onClick={onClick}
            sx={{ minHeight: 44, borderRadius: 22, fontSize: '0.95rem', '& .MuiChip-label::first-letter': { textTransform: 'uppercase' } }}
        />
    );
};

interface SubtitleChoiceProps {
    chosen: string[]
    onChoose: (languages: string[]) => void
}

/** The languages of the subtitles that come with a film. */
const SubtitleChoice: FC<SubtitleChoiceProps> = ({ chosen, onChoose }) => {
    // One that is turned off stays where it was, to be turned on again
    const [ shown, setShown ] = useState(chosen);
    const [ isPicking, setIsPicking ] = useState(false);

    const onToggle = useCallback((tag: string) => {
        onChoose(chosen.includes(tag) ? chosen.filter(i => i !== tag) : [ ...chosen, tag ].slice(-MOST));
    }, [ chosen, onChoose ]);
    const onMore = useCallback(() => setIsPicking(isOpen => !isOpen), []);
    const onPick = useCallback((tag: string) => {
        setShown(all => all.includes(tag) ? all : [ ...all, tag ]);
        if (!chosen.includes(tag)) onToggle(tag);
        setIsPicking(false);
    }, [ chosen, onToggle ]);

    return (
        <Box role='group' aria-labelledby='subtitleChoice' sx={{ mt: 2.5, mb: 1 }}>
            <Typography id='subtitleChoice' sx={{ mb: 1, fontWeight: 600 }}>{globalize.translate('RequestSubtitles')}</Typography>
            <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 1 }}>
                {shown.map(tag => <LanguageChip key={tag} tag={tag} isOn={chosen.includes(tag)} onToggle={onToggle} />)}
                <Chip
                    component='button'
                    type='button'
                    aria-expanded={isPicking}
                    icon={<Add />}
                    label={globalize.translate('RequestSubtitlesMore')}
                    variant='outlined'
                    onClick={onMore}
                    sx={{ minHeight: 44, borderRadius: 22, fontSize: '0.95rem' }}
                />
            </Stack>
            {isPicking && (
                <Box sx={{ mt: 1.5, maxHeight: 300, overflowY: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 3, pt: 1 }}>
                    <LanguagePicker chosen={chosen} action={globalize.translate('Add')} onPick={onPick} hasFocus />
                </Box>
            )}
            <Typography variant='body2' sx={{ mt: 1, color: 'text.secondary' }}>{globalize.translate(chosen.length ? 'RequestSubtitlesHelp' : 'RequestSubtitlesNone')}</Typography>
        </Box>
    );
};

export default SubtitleChoice;
