const KEY = 'pipflick-page-reloaded';
/** A page that is still missing right after this would only go round and round. */
const ONCE_IN = 30000;

/** Parts of PipFlick are loaded when somebody opens them. Without a connection, or after an update of it, they are not there. */
export const isLoadError = (error: unknown) => {
    const { name, message } = (error ?? {}) as Partial<Error>;
    return name === 'ChunkLoadError' || /loading (css )?chunk|dynamically imported module|failed to fetch|network ?error/i.test(message ?? '');
};

/** Whether loading the page once more is worth it. Says so once, and then not for a while. */
export const mayReload = (now = Date.now()) => {
    if (now - Number(sessionStorage.getItem(KEY) ?? 0) < ONCE_IN) return false;
    sessionStorage.setItem(KEY, String(now));
    return true;
};
