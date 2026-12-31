/* eslint-disable sonarjs/no-clear-text-protocols -- addresses at home */
import { describe, expect, it } from 'vitest';

import { getAppLink, getPageAddress, getTypedAddress, TYPED_APP_PATH } from './appLink';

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

describe('getTypedAddress', () => {
    it.each([
        [ 'http://192.168.1.20:8096/web/#/phone', '192.168.1.20:8096' ],
        [ 'http://192.168.1.20:8096/web/index.html?a=/b#/phone', '192.168.1.20:8096' ],
        [ 'https://films.example.com/web/#/phone?missing=1', 'https://films.example.com' ],
        [ 'https://example.com/films/web/#/phone', 'https://example.com/films' ]
    ])('%s', (page, address) => {
        expect(getTypedAddress(page)).toBe(address);
        expect(getTypedAddress(page, TYPED_APP_PATH)).toBe(`${address}/app.apk`);
    });
});
/* eslint-enable sonarjs/no-clear-text-protocols */
