/** Put here by tv/build.mjs, out of the translations of the web client. */
declare const __CAST_TEXTS__: Record<string, Record<string, string>>;

const pick = (language: string) => (/^cs\b/i.test(language) ? 'cs' : 'en-us');
let language = pick(navigator.language);

/** The TV speaks as the phone or computer that sends. */
export const setLanguage = (wished: unknown) => {
    if (typeof wished !== 'string' || !wished) return;
    language = pick(wished);
    document.documentElement.lang = language.slice(0, 2);
};

export const say = (key: string, value = '') => __CAST_TEXTS__[language][key].replace('{0}', () => value);
