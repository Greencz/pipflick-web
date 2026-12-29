import Check from '@mui/icons-material/Check';
import Search from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type KeyboardEvent, useCallback, useMemo, useRef, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useSubtitleLanguages } from './api';
import { filterLanguages, type LanguageOption } from './languages';
import { describeProblem } from './problems';

interface LanguageRowProps {
    language: LanguageOption
    isChosen?: boolean
    action: string
    isFirst: boolean
    /** The alphabet begins here. */
    isDivided: boolean
    onPick: (tag: string) => void
}

const LanguageRow: FC<LanguageRowProps> = ({ language: { tag, name, ownName }, isChosen, action, isFirst, isDivided, onPick }) => {
    const onClick = useCallback(() => onPick(tag), [ onPick, tag ]);
    return (
        <li style={isDivided ? { marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(205, 192, 224, .28)' } : undefined}>
            {/* Tab goes past the list, the arrows go through it */}
            <ListItemButton
                component='button'
                type='button'
                data-language={tag}
                aria-pressed={isChosen}
                tabIndex={isFirst ? 0 : -1}
                onClick={onClick}
                sx={{ width: '100%', minHeight: 48, gap: 1, borderRadius: 1, border: 0, bgcolor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start' }}
            >
                <Box component='span' sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                    {name}
                    {ownName && <Box component='bdi' lang={tag} sx={{ ml: 1, color: 'text.secondary', fontSize: '0.9em' }}>{ownName}</Box>}
                </Box>
                {isChosen ? <Check color='primary' /> : <Box component='span' sx={{ flexShrink: 0, color: 'primary.light', fontWeight: 600, fontSize: '0.9em' }}>{action}</Box>}
            </ListItemButton>
        </li>
    );
};

/** Where the arrow keys go. The field is above the first row, at -1. */
const getNextRow = (key: string, position: number, count: number) => {
    if (key === 'ArrowDown') return Math.min(position + 1, count - 1);
    if (position < 0) return undefined;
    switch (key) {
        case 'ArrowUp': return position - 1;
        case 'Home': return 0;
        case 'End': return count - 1;
        default: return undefined;
    }
};

export interface LanguagePickerProps {
    onPick: (tag: string) => void
    /** They stay in the list with a tick. Picking one again is up to the owner of the list. */
    chosen?: string[]
    /** They are not in the list. */
    hidden?: string[]
    /** What stands at the end of each row, "Get" when not given. */
    action?: string
    /** Puts the cursor into the field. Not for touch, where it would open the keyboard over the list. */
    hasFocus?: boolean
}

/** Every language there can be subtitles in, to look through or to type. */
const LanguagePicker: FC<LanguagePickerProps> = ({ onPick, chosen, hidden, action, hasFocus }) => {
    const { user } = useApi();
    const { languages, state, isLoading, refetch } = useSubtitleLanguages();
    const [ text, setText ] = useState('');
    const root = useRef<HTMLDivElement>(null);

    const shown = useMemo(() => filterLanguages(languages.filter(i => !hidden?.includes(i.tag)), text), [ hidden, languages, text ]);
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setText(e.target.value), []);
    const onRetry = useCallback(() => {
        void refetch();
    }, [ refetch ]);

    const onKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
        if (!root.current || e.nativeEvent.isComposing) return;
        const field = root.current.querySelector('input');
        const rows = [ ...root.current.querySelectorAll<HTMLElement>('[data-language]') ];
        const isInField = document.activeElement === field;
        if (isInField && e.key === 'Enter') {
            e.preventDefault();
            if (text.trim() && shown.length) onPick(shown[0].tag);
            return;
        }

        const position = getNextRow(e.key, rows.indexOf(document.activeElement as HTMLElement), rows.length);
        if (position === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        (position < 0 ? field : rows[position])?.focus();
    }, [ onPick, shown, text ]);

    if (isLoading) {
        return (
            <Stack direction='row' spacing={2} role='status' sx={{ alignItems: 'center', p: 2 }}>
                <CircularProgress size={24} />
                <Typography>{globalize.translate('SubtitlesLanguagesLoading')}</Typography>
            </Stack>
        );
    }

    if (state !== 'Done') {
        const { text: problem, canRetry } = describeProblem(state ?? 'Failed', user?.Policy?.IsAdministrator);
        return (
            <Alert severity='info' sx={{ m: 1 }}>
                {problem}
                {canRetry && <Box><Button variant='text' color='inherit' size='small' onClick={onRetry} sx={{ minHeight: 44 }}>{globalize.translate('SubtitlesTryAgain')}</Button></Box>}
            </Alert>
        );
    }

    return (
        <Box ref={root} onKeyDown={onKeyDown}>
            <Box sx={{ position: 'sticky', top: 0, zIndex: 1, px: 1.5, pt: 0.5, pb: 1, bgcolor: 'background.paper', backgroundImage: 'inherit' }}>
                <TextField
                    fullWidth
                    hiddenLabel
                    size='small'
                    value={text}
                    onChange={onChange}
                    // eslint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus={hasFocus}
                    placeholder={globalize.translate('SubtitlesLanguageField')}
                    slotProps={{
                        input: { startAdornment: <InputAdornment position='start'><Search /></InputAdornment>, sx: { minHeight: 48 } },
                        htmlInput: {
                            'aria-label': globalize.translate('SubtitlesLanguageField'),
                            autoComplete: 'off',
                            autoCorrect: 'off',
                            spellCheck: false,
                            enterKeyHint: 'go',
                            sx: { '&::placeholder': { opacity: 0.75 } }
                        }
                    }}
                />
            </Box>
            <List dense aria-label={globalize.translate('SubtitleLanguages')} sx={{ px: 0.5, pt: 0 }}>
                {shown.map((language, index) => (
                    <LanguageRow
                        key={language.tag}
                        language={language}
                        isChosen={chosen?.includes(language.tag)}
                        action={action ?? globalize.translate('SubtitlesLanguageGet')}
                        isFirst={!index}
                        isDivided={!text.trim() && !language.isLikely && !!shown[index - 1]?.isLikely}
                        onPick={onPick}
                    />
                ))}
            </List>
            {!shown.length && <Typography role='status' sx={{ px: 2, pb: 2 }}>{globalize.translate('SubtitlesLanguageNoMatch')}</Typography>}
        </Box>
    );
};

export default LanguagePicker;
