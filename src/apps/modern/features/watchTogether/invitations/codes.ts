/** The codes of the invitations made in this tab. The server doesn't know them any more, and nobody else should. */
const STORAGE_KEY = 'watchTogetherInvitations';

const read = (): Record<string, string> => {
    try {
        return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, string>;
    } catch {
        return {};
    }
};

export const getCode = (id: string): string | undefined => read()[id];

export const keepCode = (id: string, code: string) => sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), [id]: code }));

export const forgetCode = (id: string) => {
    const codes = read();
    Reflect.deleteProperty(codes, id);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(codes));
};
