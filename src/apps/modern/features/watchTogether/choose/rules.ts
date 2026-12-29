import type { WatchGroup } from '../types';
import type { WatchSuggestion } from './types';

/** The server refuses more. */
export const MAX_SUGGESTIONS = 5;

/** The list with a vote more or less, and who leads then. The server says the same a moment later. */
export const setVote = (suggestions: WatchSuggestion[], id: string, userId: string, isWanted: boolean): WatchSuggestion[] => {
    const voted = suggestions.map(suggestion => {
        if (suggestion.Id !== id) return suggestion;
        const others = suggestion.VotedBy.filter(i => i !== userId);
        return { ...suggestion, VotedBy: isWanted ? [ ...others, userId ] : others };
    });
    const most = Math.max(1, ...voted.filter(i => i.CanWin).map(i => i.VotedBy.length));
    return voted.map(i => ({ ...i, IsLeading: i.CanWin && i.VotedBy.length === most }));
};

/** Names of those who did not say anything yet. Whoever only got an invitation has no vote. */
export const getSilent = (group: WatchGroup, suggestions: WatchSuggestion[], userId?: string) => (
    group.Members
        .filter(member => member.IsJoined && member.UserId !== userId && !suggestions.some(i => i.VotedBy.includes(member.UserId)))
        .map(member => member.Name)
);

/** What was decided, or everything that has the most votes. */
export const getLeaders = (suggestions: WatchSuggestion[]) => {
    const winner = suggestions.find(i => i.IsWinner);
    return winner ? [ winner ] : suggestions.filter(i => i.IsLeading);
};
