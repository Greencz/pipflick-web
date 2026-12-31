const getParam = (address: string, name: string) => new URLSearchParams(address.split('?')[1]).get(name);

/** Pages that are behind "More" in the menu. */
const MORE_PATHS = [ '/notifications', '/lists', '/friends', '/requests', '/statistics', '/mypreferencesmenu' ];

/**
 * Which entry of the menu the page belongs to. Every page has one, so going left always leads somewhere sensible.
 * A film can be in any library and was mostly opened from home.
 */
export const getCurrentEntry = (address: string, libraries: string[]) => {
    const [ path ] = address.split('?');
    if (path === '/search' || path === '/discover') return path;
    if (path === '/home') return getParam(address, 'tab') === '1' ? 'more' : path;

    const library = getParam(address, 'topParentId') ?? getParam(address, 'parentId');
    const entry = library && libraries.find(i => [ 'topParentId', 'parentId' ].some(name => getParam(i, name) === library));
    if (entry) return entry;
    return MORE_PATHS.includes(path) || path.startsWith('/mypreferences') ? 'more' : '/home';
};
