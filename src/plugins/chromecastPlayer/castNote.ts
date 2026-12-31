import { pluginManager } from 'components/pluginManager';
import globalize from 'lib/globalize';

/** Why this browser sends nothing to a TV with Google Cast, and what does. Undefined when it can. */
export const getCastNote = () => {
    if (!pluginManager.plugins.some(({ id }) => id === 'chromecast')) return globalize.translate('CastUnsupported');
    // Browsers offer it only to pages with https. The app for Android brings its own
    const { chrome } = window as { chrome?: { cast?: { isAvailable?: boolean } } };
    if (!window.isSecureContext && !chrome?.cast?.isAvailable) return globalize.translate('CastUnsupportedHttp');
    return undefined;
};
