import Add from '@mui/icons-material/Add';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Check from '@mui/icons-material/Check';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import DialogContent from '@mui/material/DialogContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, type KeyboardEvent, useCallback, useEffect, useRef } from 'react';

import globalize from 'lib/globalize';

import LanguagePicker from '../subtitles/LanguagePicker';
import { getLanguageName } from '../subtitles/languages';

import { MORE, type SubtitlePicks } from './useSubtitlePicks';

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

/** The languages of the subtitles that come with a film. */
const SubtitleChoice: FC<{ picks: SubtitlePicks, title?: string, help?: string }> = ({ picks: { chosen, shown, focus, onToggle, onOpen }, title, help }) => {
    const root = useRef<HTMLDivElement>(null);

    // Back from the list, which had taken the place of all this
    useEffect(() => {
        if (focus) root.current?.querySelector<HTMLElement>(`[data-subtitle="${focus}"]`)?.focus();
    }, [ focus ]);

    return (
        <Box ref={root} role='group' aria-labelledby='subtitleChoice' sx={{ mt: 2.5, mb: 1 }}>
            <Typography id='subtitleChoice' sx={{ mb: 1, fontWeight: 600 }}>{title ?? globalize.translate('RequestSubtitles')}</Typography>
            <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 1 }}>
                {shown.map(tag => <LanguageChip key={tag} tag={tag} isOn={chosen.includes(tag)} onToggle={onToggle} />)}
                <Chip
                    component='button'
                    type='button'
                    data-subtitle={MORE}
                    icon={<Add />}
                    label={globalize.translate('RequestSubtitlesMore')}
                    variant='outlined'
                    onClick={onOpen}
                    sx={{ minHeight: 44, borderRadius: 22, fontSize: '0.95rem' }}
                />
            </Stack>
            <Typography variant='body2' sx={{ mt: 1, color: 'text.secondary' }}>{help ?? globalize.translate(chosen.length ? 'RequestSubtitlesHelp' : 'RequestSubtitlesNone')}</Typography>
        </Box>
    );
};

/** All languages. They have the window for themselves, because on a phone the keyboard takes half of it. */
export const SubtitleList: FC<{ picks: SubtitlePicks }> = ({ picks: { chosen, onPick, onBack } }) => {
    const root = useRef<HTMLDivElement>(null);
    // What was pressed is gone. The field takes the focus where there is a mouse, elsewhere it would open the keyboard.
    useEffect(() => {
        if (!root.current?.contains(document.activeElement)) root.current?.focus();
    }, []);
    const onKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        onBack();
    }, [ onBack ]);
    return (
        <DialogContent ref={root} tabIndex={-1} onKeyDown={onKeyDown} sx={{ outline: 'none', px: 1, pt: 0, minHeight: 200, height: 640 }}>
            <Button variant='text' color='inherit' startIcon={<ArrowBack />} onClick={onBack} sx={{ minHeight: 44, mx: 1, mb: 1 }}>{globalize.translate('ButtonBack')}</Button>
            <LanguagePicker chosen={chosen} action={globalize.translate('Add')} onPick={onPick} hasFocus={window.matchMedia('(pointer: fine)').matches} />
        </DialogContent>
    );
};

export default SubtitleChoice;
