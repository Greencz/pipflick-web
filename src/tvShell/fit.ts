import alert from 'components/alert';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';

import { isPacked } from './page';

const TOLD_KEY = 'pipflick-fit-told';

/** Older or newer than the other one. Only the first two numbers count: the third never changes what they say to each other. */
export const compareVersions = (own: string, other: string) => {
    const [ a, b ] = [ own, other ].map(version => version.split('.').slice(0, 2).map(part => parseInt(part, 10)));
    if ([ ...a, ...b ].some(Number.isNaN)) return 0;
    return Math.sign((a[0] - b[0]) || (a[1] - b[1]));
};

/** Samsung wants the whole page inside the app, which is then updated by the store and not together with the server. */
export const tellIfUnfit = async () => {
    if (!isPacked()) return;
    const { Version } = await ServerConnections.currentApiClient()!.getPublicSystemInfo();
    const order = compareVersions(__PACKAGE_JSON_VERSION__, Version ?? '');
    const pair = `${__PACKAGE_JSON_VERSION__} ${Version}`;
    if (!order || localStorage.getItem(TOLD_KEY) === pair) return;
    localStorage.setItem(TOLD_KEY, pair);
    await alert(globalize.translate(order > 0 ? 'TvFitOlder' : 'TvFitNewer', Version, __PACKAGE_JSON_VERSION__));
};
