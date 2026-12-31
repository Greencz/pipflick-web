/* eslint-disable sonarjs/no-clear-text-protocols, sonarjs/no-hardcoded-ip -- what people type at home */
import { describe, expect, it } from 'vitest';

import { getCandidates, getShortAddress } from './addresses';

describe('getCandidates', () => {
    it.each([
        [ 'films.example.com', [ 'https://films.example.com', 'http://films.example.com', 'http://films.example.com:8096' ] ],
        [ ' 192.168.1.20:8096/ ', [ 'https://192.168.1.20:8096', 'http://192.168.1.20:8096' ] ],
        [ 'example.com/films', [ 'https://example.com/films', 'http://example.com/films', 'http://example.com:8096/films' ] ],
        [ 'HTTP://films.example.com/web/#/home', [ 'http://films.example.com' ] ],
        [ 'https://films.example.com/web/index.html', [ 'https://films.example.com' ] ],
        [ '  ', [] ]
    ])('%s', (typed, candidates) => {
        expect(getCandidates(typed)).toEqual(candidates);
    });
});

describe('getShortAddress', () => {
    it('is what people say', () => {
        expect(getShortAddress('http://192.168.1.20:8096')).toBe('192.168.1.20:8096');
    });
});
/* eslint-enable sonarjs/no-clear-text-protocols, sonarjs/no-hardcoded-ip */
