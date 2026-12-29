import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useItems } from 'apps/modern/features/social/api';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { getProblem, type LinkProblem } from '../links/types';
import { setPlan } from '../plan/api';
import { saidNo } from '../plan/saidNo';
import { describeTime } from '../plan/time';
import { useIsAhead } from '../plan/usePlanTime';
import type { WatchGroup, WatchItem } from '../types';
import { isOthersLive, listNames } from '../utils';
import { watchTogether } from '../watchTogether';
import { decide, finish, suggest, takeBack, useSuggestions, vote } from './api';
import PickIdeas from './PickIdeas';
import { toNewPick } from './picks';
import { getLeaders, getSilent, MAX_SUGGESTIONS } from './rules';
import { startPick } from './startPick';
import SuggestionRow from './SuggestionRow';
import type { NewPick, WatchPick, WatchSuggestion } from './types';

import './choose.scss';

/** Who won, or who is missing. */
const getStatus = (group: WatchGroup, suggestions: WatchSuggestion[], userId?: string) => {
    const winner = suggestions.find(i => i.IsWinner);
    if (winner) return globalize.translate('ChooseWon', winner.Pick.Name);
    if (group.Members.length < 2 || !suggestions.some(i => i.CanWin)) return;
    if (!suggestions.some(i => i.VotedBy.includes(userId ?? ''))) return globalize.translate('ChooseYourTurn');
    const silent = getSilent(group, suggestions, userId);
    return silent.length ? globalize.translate('ChooseSilent', listNames(silent)) : globalize.translate('ChooseAllVoted');
};

/** What the buttons below the votes say. With a plan, the winner is for then, and playing it now is a second button. */
const getLabels = (leaders: WatchSuggestion[], isOverThere: boolean, startsAt?: string) => {
    if (!leaders.length) return { play: globalize.translate('ChooseNothingYet') };
    const when = startsAt && describeTime(startsAt);
    if (leaders.length > 1) {
        const now = when ? 'ChooseTieNow' : 'ChooseTie';
        return {
            play: globalize.translate(isOverThere ? 'ChooseTieNext' : now, leaders.length),
            plan: when && globalize.translate('ChooseTiePlan', leaders.length, when)
        };
    }
    const { Name: name } = leaders[0].Pick;
    const now = when ? 'ChoosePlayNow' : 'ChoosePlay';
    return {
        play: globalize.translate(isOverThere ? 'ChoosePlayNext' : now, name),
        plan: when && globalize.translate('ChoosePlan', name, when)
    };
};

interface ChoosePageProps {
    group: WatchGroup
    /** What the panel was opened for. */
    item?: WatchItem
    isConnected: boolean
    /** The winner is what the group planned. */
    onPlanned: () => void
}

/** Everybody suggests something and ticks what they would watch. One press plays what most of them want. */
const ChoosePage: FC<ChoosePageProps> = ({ group, item, isConnected, onPlanned }) => {
    const { api, user } = useApi();
    const userId = user?.Id ?? '';
    const { data: suggestions, isError } = useSuggestions(group.Id);
    const [ isBusy, setIsBusy ] = useState(false);
    const [ problem, setProblem ] = useState<LinkProblem | 'Changed' | 'Failed'>();
    const page = useRef<HTMLDivElement>(null);

    const ids = useMemo(() => (suggestions ?? []).flatMap(i => i.Pick.ItemId ?? []), [ suggestions ]);
    const { data: items } = useItems(ids);

    const leaders = getLeaders(suggestions ?? []);
    const isOverThere = isConnected || isOthersLive(group, userId);
    const isFull = (suggestions ?? []).filter(i => i.SuggestedBy === userId).length >= MAX_SUGGESTIONS;

    // Everybody who looks at the votes wants to see the winner. Only somebody who types is asked first
    const isLive = isOthersLive(group, userId);
    const wasLive = useRef(isLive);
    useEffect(() => {
        const hasStarted = isLive && !wasLive.current;
        wasLive.current = isLive;
        if (!hasStarted || isConnected || watchTogether.getState().isConnecting || saidNo.has(group.Id)) return;
        if (page.current?.querySelector('input')?.value) return;
        watchTogether.open(group.Id).then(watchTogether.closePanel).catch((err: unknown) => {
            console.error('[ChoosePage] could not come along', err);
        });
    }, [ group.Id, isConnected, isLive ]);

    const fail = useCallback((err: unknown) => {
        const found = getProblem(err);
        if (!found) console.error('[ChoosePage] that failed', err);
        setProblem(found ?? 'Failed');
    }, []);

    /** The posters are far below the place where the page says what went wrong. */
    const failIdea = useCallback((err: unknown) => {
        const found = getProblem(err);
        if (!found) console.error('[ChoosePage] could not suggest it', err);
        toast(globalize.translate(found ? `WatchLinkProblem${found}` : 'WatchTogetherFailed'));
    }, []);

    const add = useCallback(async (pick: NewPick, name: string) => {
        setProblem(undefined);
        setIsBusy(true);
        try {
            await suggest(api!, group.Id, pick);
            toast(globalize.translate('ChooseSuggested', name));
            // The posters are far below the votes
            page.current?.scrollIntoView({ block: 'start' });
        } finally {
            setIsBusy(false);
        }
    }, [ api, group.Id ]);
    const onItem = useCallback(() => {
        if (item) add(item.link ? { link: item.link } : { itemId: item.id }, item.name).catch(fail);
    }, [ add, fail, item ]);
    const onVote = useCallback((id: string, isWanted: boolean) => {
        setProblem(undefined);
        vote(api!, group.Id, id, userId, isWanted).catch(fail);
    }, [ api, fail, group.Id, userId ]);
    const onTakeBack = useCallback((id: string) => {
        setProblem(undefined);
        takeBack(api!, group.Id, id).catch(fail);
    }, [ api, fail, group.Id ]);

    /** Ends the vote and does something with the winner. Returns whether it has to wait. */
    const end = useCallback((action: (winner: WatchPick) => Promise<boolean>) => {
        setIsBusy(true);
        setProblem(undefined);
        decide(api!, group.Id, leaders.map(i => i.Id)).then(async winner => {
            if (!winner) {
                setProblem('Changed');
                return;
            }
            const isNext = await action(winner);
            // It plays or is planned already, so what is left of the vote does not matter any more
            finish(api!, group.Id, isNext).catch((err: unknown) => console.warn('[ChoosePage] could not clear the vote', err));
        }).catch(fail).finally(() => setIsBusy(false));
    }, [ api, fail, group.Id, leaders ]);
    const onPlay = useCallback(() => end(async winner => {
        const isNext = await startPick(api!, userId, group.Id, winner);
        watchTogether.closePanel();
        toast(globalize.translate(isNext ? 'ChooseIsNext' : 'ChooseWon', winner.Name));
        return isNext;
    }), [ api, end, group.Id, userId ]);

    const { Plan: plan } = group;
    const isAhead = useIsAhead(plan);
    const onPlan = useCallback(() => end(async winner => {
        const { StartsAt } = plan!;
        await setPlan(api!, group.Id, new Date(StartsAt), toNewPick(winner));
        toast(globalize.translate('ChoosePlanned', winner.Name, describeTime(StartsAt)));
        onPlanned();
        return false;
    }), [ api, end, group.Id, onPlanned, plan ]);
    const labels = getLabels(leaders, isOverThere, isAhead ? plan?.StartsAt : undefined);
    const planned = isAhead ? plan?.Pick?.Name : undefined;

    const status = getStatus(group, suggestions ?? [], userId);

    const isItemNew = !!item && !(suggestions ?? []).some(i => (item.link ? i.Pick.Link?.Url === item.link.url : i.Pick.ItemId === item.id));

    return (
        <Stack ref={page} spacing={2.5}>
            <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('ChooseHelp')}</Typography>
            {isError && <Alert severity='error'>{globalize.translate('WatchTogetherFailed')}</Alert>}
            {!!suggestions?.length && (
                <Stack spacing={1.5}>
                    <ul className='suggestions'>
                        {suggestions.map(suggestion => (
                            <SuggestionRow
                                key={suggestion.Id}
                                suggestion={suggestion}
                                group={group}
                                item={items?.find(i => i.Id === suggestion.Pick.ItemId)}
                                userId={userId}
                                onVote={onVote}
                                onTakeBack={onTakeBack}
                            />
                        ))}
                    </ul>
                    {status && <Typography role='status' sx={{ textAlign: 'center' }}>{status}</Typography>}
                    {planned && <Typography variant='body2' sx={{ color: 'text.secondary', textAlign: 'center', overflowWrap: 'anywhere' }}>{globalize.translate('ChooseSoFar', planned)}</Typography>}
                    {labels.plan && (
                        <Button variant='contained' size='large' onClick={onPlan} disabled={isBusy} sx={{ minHeight: 56, overflowWrap: 'anywhere' }}>{labels.plan}</Button>
                    )}
                    <Button variant={labels.plan ? 'outlined' : 'contained'} size='large' onClick={onPlay} disabled={isBusy || !leaders.length} sx={{ minHeight: labels.plan ? 48 : 56, overflowWrap: 'anywhere' }}>{labels.play}</Button>
                </Stack>
            )}
            {problem && (
                <Alert severity={problem === 'Changed' ? 'info' : 'error'}>
                    {problem === 'Changed' && globalize.translate('ChooseChanged')}
                    {problem === 'Failed' && globalize.translate('WatchTogetherFailed')}
                    {problem !== 'Changed' && problem !== 'Failed' && globalize.translate(`WatchLinkProblem${problem}`)}
                </Alert>
            )}

            {isFull && <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('WatchLinkProblemTooMany')}</Typography>}
            {suggestions && !isFull && (
                <Stack spacing={2}>
                    <Typography variant='h3' sx={{ fontSize: '1.1rem' }}>{globalize.translate('ChooseSuggest')}</Typography>
                    {isItemNew && (
                        <Button variant='outlined' size='large' onClick={onItem} disabled={isBusy} sx={{ minHeight: 48 }}>{globalize.translate('ChooseSuggestTitle', item.name)}</Button>
                    )}
                    <PickIdeas group={group} takenIds={ids} isBusy={isBusy} onPick={add} onError={failIdea} />
                </Stack>
            )}
        </Stack>
    );
};

export default ChoosePage;
