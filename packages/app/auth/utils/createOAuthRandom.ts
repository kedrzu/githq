import type { BrowserShape } from '@/services/Browser.js';

import { encodeBase64Url } from './encodeBase64Url.js';

/**
 * 32 random bytes as 43 characters of base64url: a `state` the Worker accepts (`OAUTH_STATE_PATTERN`), and a PKCE
 * verifier (RFC 7636) of the shortest length it allows.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function createOAuthRandom(browser: BrowserShape): string {
    const bytes = new Uint8Array(32);
    browser.getRandomValues(bytes);
    return encodeBase64Url(bytes);
}
