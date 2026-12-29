/** The page an invitation opens. */
export const INVITATION_PATH = '/invitation';
/** The name of the code in the address. */
export const CODE_PARAM = 'code';

/** Where an address opens: only on this device, only in this network, or everywhere. */
export type Reach = 'Device' | 'Network' | 'Everywhere';

const PRIVATE_NAMES = /\.(?:local|lan|home|internal|intranet|localdomain|home\.arpa)$/;

const isPrivateV4 = (host: string) => {
    const parts = host.split('.').map(Number);
    if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false;
    const [ a, b ] = parts;
    return a === 10
        || (a === 172 && b >= 16 && b <= 31)
        || (a === 192 && b === 168)
        || (a === 169 && b === 254)
        // Shared addresses, which Tailscale uses as well
        || (a === 100 && b >= 64 && b <= 127);
};

/** How far the address of a server reaches, as far as its name tells. */
export const getReach = (address: string): Reach => {
    const host = new URL(address).hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (host === 'localhost' || host.endsWith('.localhost') || host === '::1' || host === '0.0.0.0' || host.startsWith('127.')) return 'Device';
    if (host.includes(':')) return /^f[cd]|^fe[89ab]/.test(host) ? 'Network' : 'Everywhere';
    return isPrivateV4(host) || PRIVATE_NAMES.test(host) || !host.includes('.') ? 'Network' : 'Everywhere';
};

/**
 * The address that opens an invitation: the one this browser is using, because that one works for sure.
 * The code stands behind the #, so no browser ever sends it to a server by itself, not even as the referrer.
 */
export const getInvitationAddress = (code: string, page: string, serverAddress: string) => {
    const { protocol, origin, pathname } = new URL(page);
    // Some apps bring the page with them
    const base = protocol.startsWith('http') ? `${origin}${pathname}` : `${serverAddress.replace(/\/$/, '')}/web/`;
    return `${base}#${INVITATION_PATH}?${CODE_PARAM}=${code}`;
};

/** Whether an address of this app, without what stands before the #, opens an invitation. */
export const isInvitationPath = (path: string) => path.split('?')[0].replace(/^#/, '') === INVITATION_PATH;
