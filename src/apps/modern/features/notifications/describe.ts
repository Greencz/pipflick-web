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

/** The same sentence for a phone: a line that says what matters, and a line below it. */
const getShortKey = (key: string) => `${key}Short`;

/** The sentences that have such a short form, with the same gaps in it. */
const SENTENCES = [
    'WatchTogetherInvitesItem', 'WatchTogetherInvites', 'NoticeStarted', 'NoticeStartedNothing', 'NoticeJoined', 'NoticeJoinedMany', 'NoticeChoice', 'NoticeChoiceNothing',
    'NoticePlanMade', 'NoticePlanChanged', 'NoticePlanCancelled', 'NoticePlanSoon', 'NoticePlanSoonOpen', 'NoticePlanAccepted', 'NoticePlanDeclined', 'NoticeMessage', 'NoticeMessages',
    'RequestApprovedToast', 'RequestDeclinedReasonToast', 'RequestDeclinedToast', 'RequestPartlyHereToast', 'RequestArrivedToast', 'NoticeStuck', 'NoticeQuality', 'NoticeQualityBy',
    'RequestAskedToast', 'RequestStartedToast', 'RequestDiskFullToast', 'NoticeAppStopped', 'FriendAskedToast', 'NoticeFriends',
    'NoticeEpisodes', 'NoticeEpisode', 'NoticeEpisodeUnnumbered', 'NoticeList', 'NoticeListIn', 'NoticeListMany', 'NoticeListManyIn'
];

/** Every text a notification can need, so that they can be kept for later. */
export const NOTICE_TEXTS = [
    ...NOTICE_KINDS.map(kind => `NoticeKind${kind}`),
    ...SENTENCES,
    ...SENTENCES.map(getShortKey),
    'NoticePlanNoTitle', 'PlanToday', 'PlanOnDay', 'QualitySd', 'QualityHd', 'QualityFullHd', 'QualityUhd',
    'RequestProblemDownloaderNotAnswering', 'RequestProblemDownloadFailed', 'RequestProblemImportFailed', 'RequestProblemNoSpace', 'RequestProblemNotAnswering',
    'RequestProblemNothingFound', 'RequestProblemNotInLibrary', 'RequestProblemPaused', 'RequestProblemRemoved', 'RequestProblemStalled', 'RequestProblemSlow',
    'NoticeTest', 'NoticeSomething'
];

/** Kept with the texts: how the language of whoever signed in writes a time. */
export const LOCALE_KEY = 'locale';

/** How many days ahead the name of the day is enough. "Tomorrow" would be wrong once it is read after midnight. */
const DAYS_BY_NAME = 6;

const countDays = (date: Date) => {
    const now = new Date();
    return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
};

const sayMoment = ({ time, isClockOnly }: Moment, translate: (key: string) => string) => {
    const date = new Date(time);
    if (Number.isNaN(date.getTime())) return '';
    const write = (options: Intl.DateTimeFormatOptions) => {
        try {
            return date.toLocaleString(translate(LOCALE_KEY), options);
        } catch {
            // Kept by an older page, which did not know about it
            return date.toLocaleString(undefined, options);
        }
    };
    const clock = write({ hour: 'numeric', minute: '2-digit' });
    if (isClockOnly) return clock;
    const days = countDays(date);
    const today = translate('PlanToday');
    // The older page did not keep this text either
    if (days === 0 && today.includes('{0}')) return today.replace('{0}', () => clock);
    const isByName = days > 0 && days <= DAYS_BY_NAME;
    const day = write({ weekday: 'long', ...(isByName ? {} : { day: 'numeric', month: 'long' }) });
    const onDay = translate('PlanOnDay');
    return onDay.includes('{1}') ? onDay.replace(/\{(\d)\}/g, (_, index: string) => (index === '0' ? day : clock)) : `${day} ${clock}`;
};

const startLarge = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const fillGaps = (text: string, args: Gap[], translate: (key: string) => string): string => (
    // In one go, so that nothing in a name or title is taken for a gap
    text.replace(/\{(\d)\}/g, (gap: string, index: string, at: number) => {
        if (Number(index) >= args.length) return gap;
        const arg = args[Number(index)];
        if (typeof arg !== 'object') return String(arg);
        const said = 'time' in arg ? sayMoment(arg, translate) : fillGaps(translate(arg.key), arg.args ?? [], translate);
        // Our own words can begin a sentence. A name stays as it is written.
        return at === 0 ? startLarge(said) : said;
    })
);

/** Puts the words together. */
export const fillWords = ({ key, args = [] }: Words, translate: (key: string) => string): string => fillGaps(translate(key), args, translate);

/** What a phone shows: what happened, and the rest below it. With the words of a message, those. */
export const getHeadline = (notice: Notice, translate: (key: string) => string) => {
    const sentence = describeNotice(notice);
    const short = translate(getShortKey(sentence.key)).split('\n');
    const hasShort = short.length === 2;
    if (notice.Event === 'ChatMessage' && notice.Details.Text) {
        return { title: hasShort && notice.Who ? notice.Who : fillWords(sentence, translate), body: notice.Details.Text };
    }
    if (hasShort) {
        const [ title, body ] = short.map(text => fillGaps(text, sentence.args ?? [], translate));
        return { title, body };
    }
    // Something new, or texts that an older page kept
    return { title: notice.Event === 'Test' ? 'PipFlick' : translate(`NoticeKind${notice.Kind}`), body: fillWords(sentence, translate) };
};

/** Whose poster belongs to it: the film, or the series of an episode. */
export const getPictureId = ({ Kind, Event, Details }: Notice) => {
    if (Kind === 'NewEpisode') return Details.ParentId ?? Details.TargetId ?? null;
    if (Event === 'RequestHere' || Event === 'RequestPartlyHere') return Details.TargetId ?? null;
    return Details.PictureId ?? null;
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
