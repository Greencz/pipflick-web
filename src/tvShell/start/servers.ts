import { getCandidates } from './addresses';
import { load } from './platform';

export interface Server {
    Id: string
    Name: string
    Address: string
}

const KNOWN_KEY = 'pipflick-servers';
const LAST_KEY = 'pipflick-last';
const MOST_KNOWN = 5;

/** The server at exactly this address, or nothing. */
export const probe = async (address: string): Promise<Server | undefined> => {
    try {
        const { Id, ServerName } = JSON.parse(await load(`${address}/System/Info/Public`) ?? '{}') as { Id?: string, ServerName?: string };
        return Id ? { Id, Name: ServerName || 'PipFlick', Address: address } : undefined;
    } catch {
        // Something else lives there
        return undefined;
    }
};

/** All at once, because a wrong one can take long to fail. The best of those that answer counts. */
export const findAt = async (typed: string) => {
    const waiting = getCandidates(typed).map(probe);
    for (const candidate of waiting) {
        const server = await candidate;
        if (server) return server;
    }
    return undefined;
};

export const getKnown = (): Server[] => {
    try {
        return JSON.parse(localStorage.getItem(KNOWN_KEY) ?? '[]') as Server[];
    } catch {
        return [];
    }
};

export const getLast = () => {
    const id = localStorage.getItem(LAST_KEY);
    return getKnown().find(server => server.Id === id);
};

/** The one that opens by itself from now on. */
export const remember = (server: Server) => {
    const others = getKnown().filter(({ Id }) => Id !== server.Id);
    localStorage.setItem(KNOWN_KEY, JSON.stringify([ server, ...others ].slice(0, MOST_KNOWN)));
    localStorage.setItem(LAST_KEY, server.Id);
};

export const forget = ({ Id }: Server) => {
    localStorage.setItem(KNOWN_KEY, JSON.stringify(getKnown().filter(server => server.Id !== Id)));
};

/** Asks again the next time the app opens. */
export const forgetLast = () => localStorage.removeItem(LAST_KEY);
