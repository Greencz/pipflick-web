export type LinkKind = 'File' | 'Stream' | 'YouTube' | 'Vimeo';

/** An address the group can play. Its id stands in the queue. */
export interface WatchLink {
    Id: string
    Url: string
    Kind: LinkKind
    Title: string
    RunTimeTicks?: number | null
    AddedBy: string
}

/** Why an address can't be watched together. Each has a text called WatchLinkProblem…. */
export type LinkProblem =
    /* The address itself */
    'NotAnAddress' | 'SeveralAddresses' | 'HasPassword' | 'TooLong' | 'NotOneVideo' | 'ClosedSite' | 'Live'
    /* What the browser found out */
    | 'NoEmbedding' | 'NoEmbeddingByNumber' | 'Private' | 'NotFound' | 'NotShared' | 'Insecure' | 'WebPage' | 'BadFormat' | 'Unreachable' | 'Unknown'
    /* What the group says about a suggestion */
    | 'NotForEverybody' | 'TooMany'
    /* What the library says about a series */
    | 'NoMoreEpisodes';

export class LinkError extends Error {
    readonly problem: LinkProblem;

    constructor(problem: LinkProblem, details?: string) {
        super(details ? `${problem}: ${details}` : problem);
        this.problem = problem;
    }
}

/** For old browsers the class is rebuilt, and then instanceof does not know it any more. */
export const getProblem = (err: unknown) => (err as Partial<LinkError> | undefined)?.problem;

/** An address that played in this browser, ready to be added. */
export interface CheckedLink {
    url: string
    kind: LinkKind
    title: string
    runTimeTicks?: number
    startMs: number
}

/** Why the picture stands still although it should not. */
export type HoldReason = 'Connection' | 'Ad' | 'Error' | 'Blocked';
