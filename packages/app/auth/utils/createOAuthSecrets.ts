import type { BrowserShape } from '@/services/Browser.js';

import { createOAuthRandom } from './createOAuthRandom.js';
import { encodeBase64Url } from './encodeBase64Url.js';

/** What a native app's sign-in through githq's own OAuth App keeps to itself and sends GitHub. */
export interface OAuthSecrets {
    /** 43 characters of base64url, as the Worker accepts a `state` (`OAUTH_STATE_PATTERN`). */
    readonly state: string;
    /** The PKCE verifier (RFC 7636), which only the Worker's exchange gets. */
    readonly codeVerifier: string;
    /** The verifier's `code_challenge` for the method `S256`, which GitHub gets. */
    readonly codeChallenge: string;
}

/**
 * A fresh `state` and PKCE verifier from 32 random bytes each — `state` first — and the verifier's S256 challenge, for
 * one attempt of a native app's sign-in through githq's own OAuth App.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export async function createOAuthSecrets(browser: BrowserShape): Promise<OAuthSecrets> {
    const state = createOAuthRandom(browser);
    const codeVerifier = createOAuthRandom(browser);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
    return { state, codeVerifier, codeChallenge: encodeBase64Url(new Uint8Array(digest)) };
}
