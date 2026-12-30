import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useMemo, useState } from 'react';

import globalize from 'lib/globalize';

import { useSubtitleLanguages } from './api';
import LanguageList, { type LanguageRow } from './LanguageList';
import { filterLanguages } from './languages';
import LanguagesProblem from './LanguagesProblem';

export interface LanguagePickerProps {
    onPick: (tag: string) => void
    /** They stay in the list with a tick. Picking one again is up to the owner of the list. */
    chosen?: string[]
    /** What stands at the end of each row. */
    action: string
    /** Puts the cursor into the field. Not for touch, where it would open the keyboard over the list. */
    hasFocus?: boolean
}

/** Every language there can be subtitles in, to look through or to type. */
const LanguagePicker: FC<LanguagePickerProps> = ({ onPick, chosen, action, hasFocus }) => {
    const { languages, state, isLoading, refetch } = useSubtitleLanguages();
    const [ text, setText ] = useState('');

    const rows = useMemo(() => filterLanguages(languages, text).map((language, index, all): LanguageRow => ({
        ...language,
        action,
        isChosen: chosen?.includes(language.tag),
        // The alphabet begins here
        isDivided: !text.trim() && !language.isLikely && !!all[index - 1]?.isLikely
    })), [ action, chosen, languages, text ]);
    const onRow = useCallback(({ tag }: LanguageRow) => onPick(tag), [ onPick ]);

    if (isLoading) {
        return (
            <Stack direction='row' spacing={2} role='status' sx={{ alignItems: 'center', p: 2 }}>
                <CircularProgress size={24} />
                <Typography>{globalize.translate('SubtitlesLanguagesLoading')}</Typography>
            </Stack>
        );
    }

    if (state !== 'Done') return <LanguagesProblem state={state} refetch={refetch} />;

    return (
        <LanguageList rows={rows} text={text} onText={setText} onPick={onRow} hasFocus={hasFocus}>
            {!rows.length && <Typography role='status' sx={{ px: 2, pb: 2 }}>{globalize.translate('SubtitlesLanguageNoMatch')}</Typography>}
        </LanguageList>
    );
};

export default LanguagePicker;
