import { NOTICE_KINDS, type Notice } from './types';

/*
 * What a notification says and where it leads. The service worker uses this too, so nothing here may
 * need the page: only names of texts are returned, and whoever shows them finds the words.
 */

/** A moment, said in the time and the language of the device that shows it. */
interface Moment {
    time: string
    isClockOnly?: boolean
}

type Gap = string | number | Words | Moment;

/** A text and what goes into its gaps, which can be a text itself. */
export interface Words {
    key: string
    args?: Gap[]
}

const words = (key: string, ...args: Gap[]): Words => ({ key, args });

const describeEpisodes = (title: string, { Count, Season, Episode }: Notice['Details']) => {
    if (Count > 1) return words('NoticeEpisodes', title, Count);
    if (typeof Season === 'number' && typeof Episode === 'number') return words('NoticeEpisode', title, Season, Episode);
    return words('NoticeEpisodeUnnumbered', title);
};

const describeList = (who: string, { Title, Place, Count }: Notice['Details']) => {
    if (Count > 1 || !Title) return Place ? words('NoticeListManyIn', who, Count, Place) : words('NoticeListMany', who, Count);
    return Place ? words('NoticeListIn', who, Title, Place) : words('NoticeList', who, Title);
};

/** Without a title nobody chose one yet, or this person may not see it. */
const describePlan = (event: Notice['Event'], who: string, { Title, StartsAt }: Notice['Details']) => {
    const time = StartsAt ?? '';
    const title = Title ?? words('NoticePlanNoTitle');
    if (event === 'PlanSoon') return Title ? words('NoticePlanSoon', Title, { time, isClockOnly: true }) : words('NoticePlanSoonOpen', { time, isClockOnly: true });
    return words(`Notice${event}`, who, title, { time });
};

/** The sentence of a notification. */
export const describeNotice = ({ Event, Who, Details }: Notice): Words => {
    const who = Who ?? '';
    const title = Details.Title ?? '';
    const askedBy = Details.AskedBy ?? who;
    const withTitle = (key: string, without: string) => (title ? words(key, who, title) : words(without, who));
    switch (Event) {
        case 'GroupInvited': return withTitle('WatchTogetherInvitesItem', 'WatchTogetherInvites');
        case 'GroupStarted': return withTitle('NoticeStarted', 'NoticeStartedNothing');
        case 'GroupJoined': return Details.Count > 1 ? words('NoticeJoinedMany', who, Details.Count) : words('NoticeJoined', who);
        case 'ChoiceStarted': return withTitle('NoticeChoice', 'NoticeChoiceNothing');
        case 'PlanMade':
        case 'PlanChanged':
        case 'PlanCancelled':
        case 'PlanSoon':
        case 'PlanAccepted':
        case 'PlanDeclined': return describePlan(Event, who, Details);
        case 'ChatMessage': return Details.Count > 1 ? words('NoticeMessages', who, Details.Count) : words('NoticeMessage', who);
        case 'RequestApproved': return words('RequestApprovedToast', title);
        case 'RequestDeclined': return Details.Reason ? words('RequestDeclinedReasonToast', title, Details.Reason) : words('RequestDeclinedToast', title);
        case 'RequestPartlyHere': return words('RequestPartlyHereToast', title, Details.EpisodesHere ?? 0, Details.EpisodesWanted ?? 0);
        case 'RequestHere': return words('RequestArrivedToast', title);
        case 'RequestStuck': return words('NoticeStuck', title, words(Details.Problem && Details.Problem !== 'None' ? `RequestProblem${Details.Problem}` : 'RequestProblemDownloadFailed'));
        case 'RequestAsked': return words('RequestAskedToast', askedBy, title);
        case 'RequestStarted': return words('RequestStartedToast', askedBy, title);
        case 'RequestQualityChanged': {
            const quality = words(`Quality${Details.Quality ?? 'Hd'}`);
            return Details.AskedBy ? words('NoticeQualityBy', title, quality, Details.AskedBy) : words('NoticeQuality', title, quality);
        }
        case 'DiskFull': return words('RequestDiskFullToast', askedBy, title);
        case 'AppStopped': return words('NoticeAppStopped', title);
        case 'FriendAsked': return words('FriendAskedToast', who);
        case 'FriendAccepted': return words('NoticeFriends', who);
        case 'NewEpisodes': return describeEpisodes(title, Details);
        case 'ListAdded': return describeList(who, Details);
        case 'Test': return words('NoticeTest');
        // From a server that is newer than this page
        default: return words('NoticeSomething');
    }
};

/** Where the page keeps the texts for the service worker, in the language of whoever signed in. */
export const TEXTS_CACHE = 'pipflick-notices';
export const TEXTS_URL = 'notice-texts.json';

/** Every text a notification can need, so that they can be kept for later. */
export const NOTICE_TEXTS = [
    ...NOTICE_KINDS.map(kind => `NoticeKind${kind}`),
    'WatchTogetherInvitesItem', 'WatchTogetherInvites', 'NoticeStarted', 'NoticeStartedNothing', 'NoticeJoined', 'NoticeJoinedMany', 'NoticeChoice', 'NoticeChoiceNothing',
    'NoticePlanNoTitle', 'NoticePlanMade', 'NoticePlanChanged', 'NoticePlanCancelled', 'NoticePlanSoon', 'NoticePlanSoonOpen', 'NoticePlanAccepted', 'NoticePlanDeclined', 'NoticeMessage', 'NoticeMessages',
    'RequestApprovedToast', 'RequestDeclinedReasonToast', 'RequestDeclinedToast', 'RequestPartlyHereToast', 'RequestArrivedToast', 'NoticeStuck',
    'RequestProblemDownloaderNotAnswering', 'RequestProblemDownloadFailed', 'RequestProblemImportFailed', 'RequestProblemNoSpace', 'RequestProblemNotAnswering',
    'RequestProblemNothingFound', 'RequestProblemNotInLibrary', 'NoticeAppStopped', 'RequestProblemPaused', 'RequestProblemRemoved', 'RequestProblemStalled',
    'NoticeQuality', 'QualitySd', 'QualityHd', 'QualityFullHd', 'QualityUhd', 'RequestProblemSlow',
    'RequestAskedToast', 'RequestStartedToast', 'RequestDiskFullToast', 'FriendAskedToast', 'NoticeFriends',
    'NoticeEpisodes', 'NoticeEpisode', 'NoticeEpisodeUnnumbered', 'NoticeList', 'NoticeListIn', 'NoticeListMany', 'NoticeListManyIn', 'NoticeTest', 'NoticeSomething'
];

/** Kept with the texts: how the language of whoever signed in writes a time. */
export const LOCALE_KEY = 'locale';

const sayMoment = ({ time, isClockOnly }: Moment, locale: string) => {
    const date = new Date(time);
    if (Number.isNaN(date.getTime())) return '';
    const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', ...(isClockOnly ? {} : { weekday: 'long', day: 'numeric', month: 'long' }) };
    try {
        return date.toLocaleString(locale, options);
    } catch {
        // Kept by an older page, which did not know about it
        return date.toLocaleString(undefined, options);
    }
};

/** Puts the words together. */
export const fillWords = ({ key, args = [] }: Words, translate: (key: string) => string): string => (
    // In one go, so that nothing in a name or title is taken for a gap
    translate(key).replace(/\{(\d)\}/g, (gap: string, index: string) => {
        if (Number(index) >= args.length) return gap;
        const arg = args[Number(index)];
        if (typeof arg !== 'object') return String(arg);
        return 'time' in arg ? sayMoment(arg, translate(LOCALE_KEY)) : fillWords(arg, translate);
    })
);

/** What a phone shows: what it is about, and the sentence below it. With the words of a message, those. */
export const getHeadline = (notice: Notice, translate: (key: string) => string) => {
    const sentence = fillWords(describeNotice(notice), translate);
    if (notice.Event === 'ChatMessage' && notice.Details.Text) return { title: sentence, body: notice.Details.Text };
    return { title: notice.Event === 'Test' ? 'PipFlick' : translate(`NoticeKind${notice.Kind}`), body: sentence };
};

/** The page a notification leads to. Groups open in the panel, so they have none. */
export const getNoticePath = ({ Kind, Event, Details }: Notice) => {
    const { TargetId, ParentId, Count } = Details;
    switch (Kind) {
        case 'Friend': return '/friends';
        case 'List': return TargetId ? `/lists?id=${TargetId}` : '/lists';
        case 'AdminRequest':
        case 'AdminDisk': return '/requests';
        case 'AdminApps': return '/dashboard/apps';
        case 'Request': return TargetId && (Event === 'RequestHere' || Event === 'RequestPartlyHere') ? `/details?id=${TargetId}` : '/requests';
        case 'NewEpisode': {
            const id = Count > 1 ? ParentId ?? TargetId : TargetId ?? ParentId;
            return id ? `/details?id=${id}` : '/home';
        }
        default: return null;
    }
};

/** Whether somebody who looks at this page has seen what the notification is about. */
export const isAbout = (notice: Notice, pathname: string, search: string) => {
    const path = getNoticePath(notice);
    if (!path) return false;
    const [ page, query ] = path.split('?');
    if (page !== pathname) return false;
    const wanted = new URLSearchParams(query).get('id');
    const shown = new URLSearchParams(search).get('id');
    // Without a list of its own, the page shows all of them
    return wanted ? wanted === shown : page !== '/home';
};
