import { describe, expect, it } from 'vitest';

import { getAppLink, getPageAddress } from './appLink';

const PAGE = 'https://films.example/web/#/invitation?code=a%26b';

describe('getAppLink', () => {
    it('carries the whole address, also what stands behind the #', () => {
        const link = getAppLink(PAGE, 'test.app');
        const [ , address, rest ] = /^intent:\/\/open\?link=([^#]+)#(.+)$/.exec(link)!;
        expect(decodeURIComponent(address)).toBe(PAGE);
        expect(rest).toBe(`Intent;scheme=pipflick;package=test.app;S.browser_fallback_url=${encodeURIComponent('https://films.example/web/#/phone?missing=1')};end`);
    });
});

describe('getPageAddress', () => {
    it('stays on the same server and in the same folder', () => {
        expect(getPageAddress('https://films.example:8096/base/web/?a=1#/home', '/phone')).toBe('https://films.example:8096/base/web/?a=1#/phone');
    });
});
