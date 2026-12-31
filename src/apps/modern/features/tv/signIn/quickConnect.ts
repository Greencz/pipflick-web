/** How often to ask whether somebody said yes on the phone. */
const ASK_INTERVAL = 2000;
/** The server forgets a code after ten minutes, or when it starts again. */
const UNKNOWN_SECRET = 404;
const SWITCHED_OFF = 401;

const DIGITS_TOGETHER = 3;

export interface QuickConnectRequest {
    Code: string
    Secret: string
    Authenticated?: boolean
}

export interface QuickConnectServer {
    initiate: () => Promise<QuickConnectRequest>
    check: (secret: string) => Promise<QuickConnectRequest>
}

export interface QuickConnectListener {
    onCode: (code: string) => void
    /** Somebody said yes, and the secret gives the account. */
    onApproved: (secret: string) => void
    onSwitchedOff: () => void
    /** Whether the server doesn't answer. It is asked again. */
    onTrouble: (isInTrouble: boolean) => void
}

/** "482913" is easier to copy as "482 913". */
export const formatCode = (code: string) => code.replace(new RegExp(`(\\d{${DIGITS_TOGETHER}})(?=\\d)`, 'g'), '$1 ');

/** What the phone opens when it scans the code: this page, or the one on the server when the app brings its own pages. */
export const getSignInAddress = (page: string, serverAddress: string, code: string) => {
    const server = serverAddress.replace(/\/$/, '');
    const start = page.startsWith(`${server}/`) ? page.split(/[?#]/)[0] : `${server}/web/`;
    return `${start}#/quickconnect?code=${encodeURIComponent(code)}`;
};

/** Keeps a code that works on the screen until somebody said yes to it. */
export const watchQuickConnect = (server: QuickConnectServer, listener: QuickConnectListener) => {
    let isStopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let secret: string | undefined;

    const ask = async () => {
        if (!secret) {
            const request = await server.initiate();
            if (isStopped) return;
            secret = request.Secret;
            listener.onTrouble(false);
            listener.onCode(request.Code);
            return;
        }
        const { Authenticated: isApproved } = await server.check(secret);
        if (isStopped) return;
        listener.onTrouble(false);
        if (!isApproved) return;
        isStopped = true;
        listener.onApproved(secret);
    };

    const onError = (error: { status?: number } | undefined) => {
        if (isStopped) return;
        if (error?.status === SWITCHED_OFF) {
            isStopped = true;
            listener.onSwitchedOff();
        } else if (error?.status === UNKNOWN_SECRET) {
            secret = undefined;
        } else {
            listener.onTrouble(true);
        }
    };

    const next = () => {
        ask().catch(onError).then(() => {
            if (!isStopped) timer = setTimeout(next, ASK_INTERVAL);
        }).catch((err: unknown) => console.error('[TvSignIn] could not go on', err));
    };
    next();

    return () => {
        isStopped = true;
        clearTimeout(timer);
    };
};
