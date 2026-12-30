const LIMIT = 8;

const getKey = (userId: string) => `pipflick-searches-${userId}`;

/** What this account searched for on this device, the newest first. */
export const getRecentSearches = (userId?: string): string[] => {
    if (!userId) return [];

    try {
        const saved: unknown = JSON.parse(localStorage.getItem(getKey(userId)) ?? '[]');
        return Array.isArray(saved) ? saved.filter((term): term is string => typeof term === 'string' && Boolean(term)).slice(0, LIMIT) : [];
    } catch {
        return [];
    }
};

const save = (userId: string, terms: string[]) => {
    try {
        localStorage.setItem(getKey(userId), JSON.stringify(terms));
    } catch {
        // No room or not allowed: then it is not remembered
    }
};

export const addRecentSearch = (userId: string | undefined, text: string) => {
    const term = text.trim();
    if (!userId || term.length < 2) return;

    const isSame = (other: string) => other.toLocaleLowerCase() === term.toLocaleLowerCase();
    save(userId, [ term, ...getRecentSearches(userId).filter(other => !isSame(other)) ].slice(0, LIMIT));
};

export const clearRecentSearches = (userId?: string) => {
    if (userId) localStorage.removeItem(getKey(userId));
};
