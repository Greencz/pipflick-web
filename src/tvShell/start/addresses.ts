/** The port of a server that nobody changed. */
const USUAL_PORT = 8096;

/**
 * What somebody can mean by what they typed, the best first. Nobody types https:// with a remote control, and at home there is
 * often only the name of a computer.
 */
export const getCandidates = (typed: string): string[] => {
    const scheme = /^\s*(https?):/i.exec(typed)?.[1].toLowerCase();
    const parts = typed.replace(/\s/g, '').replace(/^https?:/i, '').split('/').filter(Boolean);
    const web = parts.findIndex((part, i) => i > 0 && part.toLowerCase() === 'web');
    const [ host, ...path ] = web < 0 ? parts : parts.slice(0, web);
    if (!host) return [];
    const text = [ host, ...path ].join('/');
    if (scheme) return [ `${scheme}://${text}` ];
    const candidates = [ `https://${text}`, `http://${text}` ];
    if (!host.includes(':')) {
        const withPort = [ `${host}:${USUAL_PORT}`, ...path ].join('/');
        candidates.push(`http://${withPort}`);
    }
    return candidates;
};

/** As people say it. */
export const getShortAddress = (address: string) => address.replace(/^https?:\/\//, '');
