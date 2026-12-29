import { useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import { useBackToClose } from 'hooks/useBackToClose';
import globalize from 'lib/globalize';

import { useSubtitleLanguages } from '../subtitles/api';
import { toTag } from '../subtitles/languages';

/** The server does not take more. */
const MOST = 8;

/** Stands for the button that opens the list. */
export const MORE = 'more';

export interface SubtitlePicks {
    /** Those that come. */
    chosen: string[]
    /** Also those that were turned off, so that they can be turned on again. */
    shown: string[]
    isPicking: boolean
    /** Where the keyboard goes on after the list. */
    focus?: string
    onToggle: (tag: string) => void
    onPick: (tag: string) => void
    onOpen: () => void
    onBack: () => void
}

/**
 * The languages of the subtitles that come with it. At first somebody's own and English, as far as the server can
 * find subtitles in them.
 * @param first Other languages to begin with, once they are known.
 * @returns Nothing when the server cannot find any subtitles.
 */
export const useSubtitlePicks = (first?: string[]): SubtitlePicks | undefined => {
    const { user } = useApi();
    const { languages, state } = useSubtitleLanguages();
    const [ picks, setPicks ] = useState<{ chosen: string[], shown: string[] }>();
    const [ isPicking, setIsPicking ] = useState(false);
    const [ focus, setFocus ] = useState<string>();

    const own = toTag(user?.Configuration?.SubtitleLanguagePreference) ?? toTag(globalize.getCurrentLocale());
    const isFound = (tag?: string): tag is string => languages.some(i => i.tag === tag);
    const mine = [ ...new Set([ own, 'en' ]) ].filter(isFound);
    const usual = first?.length ? first.filter(isFound) : mine;
    const { chosen, shown } = picks ?? { chosen: usual, shown: [ ...new Set([ ...usual, ...mine ]) ] };

    const onOpen = useCallback(() => setIsPicking(true), []);
    const onBack = useCallback(() => {
        setIsPicking(false);
        setFocus(MORE);
    }, []);
    useBackToClose(isPicking, onBack);

    const onToggle = (tag: string) => setPicks({ shown, chosen: chosen.includes(tag) ? chosen.filter(i => i !== tag) : [ ...chosen, tag ].slice(-MOST) });
    const onPick = (tag: string) => {
        setPicks({ shown: shown.includes(tag) ? shown : [ ...shown, tag ], chosen: chosen.includes(tag) ? chosen : [ ...chosen, tag ].slice(-MOST) });
        setIsPicking(false);
        setFocus(tag);
    };

    return state === 'Done' ? { chosen, shown, isPicking, focus, onToggle, onPick, onOpen, onBack } : undefined;
};
