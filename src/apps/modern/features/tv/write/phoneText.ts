/** The page on the phone. */
const WRITE_PATH = '/write';
/** Tells whoever owns the field that the text is finished, and not only typed. */
export const PHONE_TEXT_EVENT = 'phonetext';

const TO_PARAM = 'to';
const WHAT_PARAM = 'what';
/** The more there is in the code, the smaller are its squares. */
const LONGEST_NAME = 40;

/** Passwords are nobody else's business, and not on a second screen either. Dates and numbers have keys of their own. */
const WRITABLE_TYPES = [ 'text', 'search', 'url', 'email' ];

export const canWriteWithPhone = (element: Element | null): element is HTMLInputElement | HTMLTextAreaElement => {
    if (element instanceof HTMLTextAreaElement) return !element.readOnly;
    return element instanceof HTMLInputElement && !element.readOnly && WRITABLE_TYPES.includes(element.type);
};

/** What the field is called, so the phone can say what it is for. */
export const getFieldName = (element: HTMLInputElement | HTMLTextAreaElement) => {
    const label = element.getAttribute('aria-label') ?? element.labels?.[0]?.textContent ?? element.getAttribute('label') ?? element.placeholder;
    return label.trim().slice(0, LONGEST_NAME);
};

export const getWriteAddress = (page: string, serverAddress: string, sessionId: string, name: string) => {
    const server = serverAddress.replace(/\/$/, '');
    const start = page.startsWith(`${server}/`) ? page.split(/[?#]/)[0] : `${server}/web/`;
    const query = new URLSearchParams({ [TO_PARAM]: sessionId });
    if (name) query.set(WHAT_PARAM, name);
    return `${start}#${WRITE_PATH}?${query}`;
};

export const readWriteAddress = (params: URLSearchParams) => ({
    sessionId: params.get(TO_PARAM) ?? '',
    name: (params.get(WHAT_PARAM) ?? '').slice(0, LONGEST_NAME)
});
