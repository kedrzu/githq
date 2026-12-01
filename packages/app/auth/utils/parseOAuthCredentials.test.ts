import { describe, expect, test } from 'bun:test';

import type { OAuthCredentials } from '@githq/github/oauth.js';

import { parseOAuthCredentials } from './parseOAuthCredentials.js';
import { stringifyOAuthCredentials } from './stringifyOAuthCredentials.js';

const OWN_APP: OAuthCredentials = { accessToken: 'gho_a', refreshToken: 'ghr_a', expiresAt: 1_000, clientId: null };
const ORGANIZATION_APP: OAuthCredentials = {
    accessToken: 'gho_b',
    refreshToken: null,
    expiresAt: null,
    clientId: 'Ov23lif2w5Bag9u6xwag',
};

describe('parseOAuthCredentials', () => {
    test.each([OWN_APP, ORGANIZATION_APP])('reads back what was written, with its client ID', credentials => {
        expect(parseOAuthCredentials(stringifyOAuthCredentials(credentials))).toEqual(credentials);
    });

    test('refuses credentials of the old shape, without a client ID', () => {
        const old = JSON.stringify({ accessToken: 'gho_a', refreshToken: null, expiresAt: null });
        expect(parseOAuthCredentials(old)).toBeNull();
    });

    test.each(['Iv1.0123456789abcdef', 'e2e-client', '', 42])('refuses the malformed client ID %p', clientId => {
        const stored = JSON.stringify({ ...ORGANIZATION_APP, clientId });
        expect(parseOAuthCredentials(stored)).toBeNull();
    });
});
