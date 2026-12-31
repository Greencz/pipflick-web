import Check from '@mui/icons-material/Check';
import Search from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import TextField from '@mui/material/TextField';
import React, { type ChangeEvent, type FC, type KeyboardEvent, type PropsWithChildren, type ReactNode, useCallback, useRef } from 'react';

import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';

import type { LanguageOption } from './languages';

export interface LanguageRow extends LanguageOption {
    /** Tells two rows of one language apart. */
    id?: string
    isChosen?: boolean
    /** What stands at the end of the row. */
    action?: string
    /** Stands beside the name. */
    note?: ReactNode
    /** Something else begins here. */
    isDivided?: boolean
}

interface RowProps {
    row: LanguageRow
    isFirst: boolean
    onPick: (row: LanguageRow) => void
}

const Row: FC<RowProps> = ({ row, isFirst, onPick }) => {
    const { tag, name, ownName, isChosen, action, note, isDivided } = row;
    const onClick = useCallback(() => onPick(row), [ onPick, row ]);
    return (
        <li style={isDivided ? { marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(205, 192, 224, .28)' } : undefined}>
            {/* Tab goes past the list, the arrows go through it. On a TV they go everywhere */}
            <ListItemButton
                component='button'
                type='button'
                data-language={tag}
                aria-pressed={isChosen}
                tabIndex={isFirst || layoutManager.tv ? 0 : -1}
                onClick={onClick}
                sx={{ width: '100%', minHeight: 48, gap: 1, borderRadius: 1, border: 0, bgcolor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start' }}
            >
                <Box component='span' sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                    {name}
                    {ownName && <Box component='bdi' lang={tag} sx={{ ml: 1, color: 'text.secondary', fontSize: '0.9em' }}>{ownName}</Box>}
                    {note && <Box component='span' sx={{ ml: 1, fontSize: '0.9em' }}>{note}</Box>}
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

interface LanguageListProps {
    /** What is left of them after typing. */
    rows: LanguageRow[]
    text: string
    onText: (text: string) => void
    onPick: (row: LanguageRow) => void
    /** A few languages are seen at once. */
    hasField?: boolean
    /** Puts the cursor into the field. Not for touch, where it would open the keyboard over the list. */
    hasFocus?: boolean
}

/** Languages to look through, with a field to type one. What belongs below the list goes inside. */
const LanguageList: FC<PropsWithChildren<LanguageListProps>> = ({ rows, text, onText, onPick, hasField = true, hasFocus, children }) => {
    const root = useRef<HTMLDivElement>(null);
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => onText(e.target.value), [ onText ]);

    const onKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
        if (!root.current || e.nativeEvent.isComposing) return;
        const field = root.current.querySelector('input');
        const buttons = [ ...root.current.querySelectorAll<HTMLElement>('[data-language]') ];
        if (field && document.activeElement === field && e.key === 'Enter') {
            e.preventDefault();
            if (text.trim() && rows.length) onPick(rows[0]);
            return;
        }

        if (layoutManager.tv) return;
        const position = getNextRow(e.key, buttons.indexOf(document.activeElement as HTMLElement), buttons.length);
        if (position === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        (position < 0 ? field : buttons[position])?.focus();
    }, [ onPick, rows, text ]);

    return (
        <Box ref={root} onKeyDown={onKeyDown}>
            {hasField && (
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
                                'data-keep-text': 'off',
                                autoComplete: 'off',
                                autoCorrect: 'off',
                                spellCheck: false,
                                enterKeyHint: 'go',
                                sx: { '&::placeholder': { opacity: 0.75 } }
                            }
                        }}
                    />
                </Box>
            )}
            {rows.length > 0 && (
                <List dense aria-label={globalize.translate('SubtitleLanguages')} sx={{ px: 0.5, pt: 0 }}>
                    {rows.map((row, index) => <Row key={row.id ?? row.tag} row={row} isFirst={!index} onPick={onPick} />)}
                </List>
            )}
            {children}
        </Box>
    );
};

export default LanguageList;
