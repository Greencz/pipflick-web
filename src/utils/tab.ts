const STORAGE_KEY = 'pipflickTab';

/** Only a page that is loaded again finds a name here. A copy of a tab comes from one that is still open, and gets its own. */
const createName = () => {
    const name = sessionStorage.getItem(STORAGE_KEY) ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.removeItem(STORAGE_KEY);
    return name;
};

/** What this tab calls itself. All tabs of a browser are one device for the server, which has to know which one watches. */
export const tabName = createName();

window.addEventListener('pagehide', () => sessionStorage.setItem(STORAGE_KEY, tabName));
window.addEventListener('pageshow', () => sessionStorage.removeItem(STORAGE_KEY));
