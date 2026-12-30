import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useCallback, useMemo, useRef, useState } from 'react';

import globalize from 'lib/globalize';

import { useSubtitleLanguages } from './api';
import LanguageList, { type LanguageRow } from './LanguageList';
import { filterLanguages, foldText, getLanguageOptions, sortLanguages } from './languages';
import LanguagesProblem from './LanguagesProblem';
import { getShortList } from './shortList';

export const LANGUAGE_OFF = 'off';

export interface HereLanguage {
    tag: string
    /** For what has no language. */
    name?: string
    note?: ReactNode
}

interface FilmLanguagesProps {
    /** What the film has. */
    here: HereLanguage[]
    onPickHere: (tag: string) => void
    hereAction?: string
    /** The one that is on. */
    current?: string
    hasOff?: boolean
    /** Offers the other languages too, except for those in `complete`. */
    onGet?: (tag: string) => void
    /** The languages nobody has to get any more. */
    complete?: string[]
    /** Puts the cursor into the field. Not for touch, where it would open the keyboard over the list. */
    hasFocus?: boolean
    hint?: string
}

const NOTHING: string[] = [];

/** The languages of a film, the likely ones first. Any other can be typed, and be fetched when there is somebody to do it. */
const FilmLanguages: FC<FilmLanguagesProps> = ({ here, onPickHere, hereAction, current, hasOff, onGet, complete = NOTHING, hasFocus, hint }) => {
    const { languages, known, preferred, state, isLoading, refetch } = useSubtitleLanguages();
    const [ text, setText ] = useState('');
    const [ isAll, setIsAll ] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const canGet = !!onGet;

    const hereRows = useMemo(() => {
        const locale = globalize.getCurrentLocale() || 'en';
        const named = getLanguageOptions(here.filter(i => !i.name).map(({ tag }) => known.find(i => i.Tag === tag) ?? { Tag: tag, Name: tag }), locale);
        const nameless = here.filter(i => i.name).map(({ tag, name }) => ({ tag, name: name!, searchText: [ foldText(name!), '', '' ] as [string, string, string] }));
        return [ ...sortLanguages(named, [ current, ...preferred ]), ...nameless ].map((i): LanguageRow => ({
            ...i,
            action: hereAction,
            isChosen: current === undefined ? undefined : i.tag === current,
            note: here.find(j => j.tag === i.tag)?.note
        }));
    }, [ current, here, hereAction, known, preferred ]);
    const otherRows = useMemo(() => (canGet ? languages : []).filter(i => !complete.includes(i.tag)).map((i): LanguageRow => ({
        ...i,
        id: `get-${i.tag}`,
        action: globalize.translate('SubtitlesLanguageGet')
    })), [ canGet, complete, languages ]);

    const isTyping = !!text.trim();
    const { rows, more } = useMemo(() => {
        if (isTyping) return { rows: [ ...filterLanguages(hereRows, text), ...filterLanguages(otherRows, text) ] as LanguageRow[], more: 0 };
        const short = getShortList(hereRows, otherRows, isAll);
        const off: LanguageRow = { tag: LANGUAGE_OFF, name: globalize.translate('Off'), searchText: [ '', '', '' ], isChosen: current === LANGUAGE_OFF };
        return {
            rows: [ ...(hasOff ? [ off ] : []), ...short.here, ...short.others.map((i, index) => (index || !(short.here.length || hasOff) ? i : { ...i, isDivided: true })) ],
            // What has no language is not one
            more: short.more && short.more - here.filter(i => i.name).length
        };
    }, [ current, hasOff, here, hereRows, isAll, isTyping, otherRows, text ]);

    const onPick = useCallback(({ id, tag }: LanguageRow) => {
        if (id) onGet?.(tag);
        else onPickHere(tag);
    }, [ onGet, onPickHere ]);
    const onAll = useCallback(() => {
        const count = rows.length;
        setIsAll(true);
        // The button is gone, so the keys go on where the list goes on
        requestAnimationFrame(() => root.current?.querySelectorAll<HTMLElement>('[data-language]')[count]?.focus({ preventScroll: true }));
    }, [ rows.length ]);

    // With only a few here, the others are expected below them
    const isMissing = isTyping ? !rows.length : !here.length || (!otherRows.length && here.length < 6 && state !== 'NotConnected');
    const isProblem = isMissing && canGet && !isLoading && state !== 'Done';
    return (
        <Box ref={root}>
            <LanguageList rows={rows} text={text} onText={setText} onPick={onPick} hasField={canGet || hereRows.length > 8} hasFocus={hasFocus}>
                {more > 0 && (
                    <Button variant='text' onClick={onAll} sx={{ mx: 0.5, px: 1.5, minHeight: 48, fontSize: '0.95rem', textTransform: 'none' }}>
                        {globalize.translate('SubtitlesLanguageAll', `${more}`)}
                    </Button>
                )}
                {isMissing && canGet && isLoading && <Typography role='status' sx={{ px: 2, pb: 2 }}>{globalize.translate('SubtitlesLanguagesLoading')}</Typography>}
                {isProblem && <LanguagesProblem state={state} refetch={refetch} />}
                {isTyping && !rows.length && !isProblem && !(canGet && isLoading) && <Typography role='status' sx={{ px: 2, pb: 2 }}>{globalize.translate('SubtitlesLanguageNoMatch')}</Typography>}
                {hint && !isTyping && <Typography variant='body2' color='textSecondary' sx={{ px: 2, pt: 0.5, pb: 1.5 }}>{hint}</Typography>}
            </LanguageList>
        </Box>
    );
};

export default FilmLanguages;
