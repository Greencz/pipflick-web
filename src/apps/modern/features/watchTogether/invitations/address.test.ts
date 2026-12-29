import { describe, expect, it } from 'vitest';

import { getInvitationAddress, getReach, isInvitationPath } from './address';

describe('getReach', () => {
    it.each([
        'https://localhost:8096/web/', 'https://127.0.0.1:8225/', 'https://127.1.2.3/', 'https://[::1]:8096/', 'https://pip.localhost/'
    ])('knows that %s is only this device', address => {
        expect(getReach(address)).toBe('Device');
    });

    it.each([
        'https://192.168.1.20:8097/web/', 'https://10.0.0.5/', 'https://172.16.0.1/', 'https://172.31.255.1/', 'https://169.254.3.4/', 'https://100.101.102.103/',
        'https://tower:8097/', 'https://tower.local/', 'https://nas.lan/', 'https://nas.home.arpa/', 'https://[fd00::1]/', 'https://[fe80::1]/'
    ])('knows that %s is only this network', address => {
        expect(getReach(address)).toBe('Network');
    });

    it.each([
        'https://flick.example.com/web/', 'https://172.32.0.1/', 'https://100.128.0.1/', 'https://8.8.8.8/', 'https://192.169.1.1/', 'https://10.example.com/',
        'https://local.example.com/', 'https://[2001:db8::1]/'
    ])('takes %s for an address that works everywhere', address => {
        expect(getReach(address)).toBe('Everywhere');
    });
});

describe('getInvitationAddress', () => {
    it('uses the address of the page, and keeps the code behind the #', () => {
        const address = getInvitationAddress('a-b_c', 'https://flick.example.com/base/web/?x=1#/video', 'https://10.0.0.1:8096');
        expect(address).toBe('https://flick.example.com/base/web/#/invitation?code=a-b_c');
        expect(new URL(address).hash).toContain('a-b_c');
        expect(isInvitationPath(new URL(address).hash)).toBe(true);
    });

    it('uses the server where the page came with an app', () => {
        expect(getInvitationAddress('x', 'file:///app/index.html#/home', 'https://flick.example.com/')).toBe('https://flick.example.com/web/#/invitation?code=x');
    });
});

describe('isInvitationPath', () => {
    it.each([ [ '/invitation?code=x', true ], [ '#/invitation', true ], [ '/invitations', false ], [ '/home', false ], [ '', false ] ])('%s: %s', (path, isOne) => {
        expect(isInvitationPath(path)).toBe(isOne);
    });
});
