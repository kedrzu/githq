import { hasOAuthScopes, OAUTH_CALLBACK_PATH, OAUTH_DESKTOP_TOKEN_PATH, OAUTH_SCOPES } from '@githq/github/oauth.js';
import { parseJson } from '@githq/github/utils/parseJson.js';
import type { Resolved } from '@nzyme/ioc/Injectable.js';
import { defineService } from '@nzyme/ioc/Service.js';
import { Logger } from '@nzyme/logging/Logger.js';
import { assert } from '@nzyme/utils/assert.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';
import { shallowRef } from 'vue';

import { AuthStore } from '@/auth/AuthStore.js';
import { AUTH_DESKTOP_PATH, DESKTOP_APP_ORIGIN } from '@/auth/routeAccess.js';
import { encodeBase64Url } from '@/auth/utils/encodeBase64Url.js';
import { readOAuthTokenAnswer } from '@/auth/utils/readOAuthTokenAnswer.js';
import { withUsageStatisticsChoice } from '@/auth/utils/withUsageStatisticsChoice.js';
import { Browser } from '@/services/Browser.js';

import { NativeBridge } from './NativeBridge.js';

/**
 * Why a browser sign-in did not end signed in: `denied` — the user declined on GitHub; `timedOut` — the browser did
 * not come back within 10 minutes; `offline` — githq's Worker or GitHub could not be reached; `missingScopes` — GitHub
 * granted less than githq asks for, so the token was refused; `noBrowser` — the system browser could not be opened;
 * `failed` — anything else.
 */
export type BrowserSignInFailure = 'denied' | 'timedOut' | 'offline' | 'missingScopes' | 'noBrowser' | 'failed';

/**
 * Where the browser sign-in is: `idle` — nothing started (S5); `requesting` — opening the port and the browser;
 * `waiting` — GitHub's consent screen is open in the browser at `authorizeUrl` and githq waits for it to come back,
 * then for GitHub to trade the code and say whose the token is (S10); `failed` — the attempt ended without signing in
 * (S11, S12). Signed in, the session moves the app on from the sign-in screen.
 */
export type BrowserSignInState =
    | { readonly kind: 'idle' }
    | { readonly kind: 'requesting' }
    | { readonly kind: 'waiting'; readonly authorizeUrl: string }
    | { readonly kind: 'failed'; readonly failure: BrowserSignInFailure };

/** The desktop app's sign-in with githq's own OAuth App in the system browser. */
export interface BrowserSignInShape {
    /** Reactive. */
    readonly state: BrowserSignInState;
    /**
     * Abandons any attempt under way and starts a new one: opens the port GitHub sends the browser back to and GitHub's
     * consent screen in the browser; resolves once it is open or the attempt failed. The rest — waiting for the
     * browser, trading the code, signing in — goes on behind it.
     */
    start(): Promise<void>;
    /** "Open GitHub again": the waiting attempt's consent screen in the browser once more, for a tab closed by mistake. */
    reopen(): Promise<void>;
    /** Abandons the attempt under way, closing its port, and goes back to `idle`: whatever it still answers is dropped. */
    cancel(): void;
}

/** The page the listener sends the browser on to once GitHub came back, which says the tab may close (G36–G38). */
const DONE_URL = DESKTOP_APP_ORIGIN + AUTH_DESKTOP_PATH;

/**
 * The desktop app's sign-in through githq's own OAuth App over a loopback redirect (RFC 8252), one attempt at a time:
 * the native listener (`loopback_start`) on a port of `127.0.0.1`, GitHub's consent screen opened in the system
 * browser with that port as the `redirect_uri`, a random `state` and a PKCE challenge (S256), then the code the
 * browser brings back (`loopback_finish`) traded for a token by the Worker ({@link OAUTH_DESKTOP_TOKEN_PATH}) with the
 * verifier only this attempt holds. A token is accepted only from the attempt still current, only with every scope
 * githq asks for (`hasOAuthScopes`), and is kept with what renews it through `AuthStore.signInWithToken`.
 */
export type BrowserSignIn = Resolved<typeof BrowserSignIn>;
export const BrowserSignIn = defineService({
    name: 'BrowserSignIn',
    deps: {
        auth: AuthStore,
        bridge: NativeBridge,
        browser: Browser,
        logger: Logger,
    },
    setup({ auth, bridge, browser, logger }): BrowserSignInShape {
        const stateRef = shallowRef<BrowserSignInState>({ kind: 'idle' });
        // Aborted when the attempt is abandoned — started again or cancelled — so nothing it answers later counts.
        let attempt = new AbortController();
        // Counts the starts, so an attempt abandoned while its port opened tells a cancel from a newer start.
        let starts = 0;

        return {
            get state() {
                return stateRef.value;
            },
            start,
            reopen,
            cancel,
        };

        async function start() {
            const clientId = __GITHUB_CLIENT_ID__;
            assert(clientId !== null, "The desktop build has githq's own OAuth App's client ID");
            const signal = abandon();
            const number = ++starts;
            stateRef.value = { kind: 'requesting' };

            const state = createRandom();
            const codeVerifier = createRandom();
            const codeChallenge = await createChallenge(codeVerifier);
            if (signal.aborted) {
                return;
            }

            const started = await bridge.startLoopbackSignIn({ state, doneUrl: DONE_URL }).catch((error: unknown) => {
                logger.warn('The browser sign-in could not listen for GitHub', { error });
                return null;
            });
            if (signal.aborted) {
                // Cancelled while the port was opening, `loopback_cancel` maybe before it: closed here too. A newer
                // start closed it itself, and closing now would close the newer one's.
                if (started && number === starts) {
                    closePort();
                }
                return;
            }

            if (!started) {
                stateRef.value = { kind: 'failed', failure: 'failed' };
                return;
            }

            const redirectUri = `http://127.0.0.1:${started.port}${OAUTH_CALLBACK_PATH}`;
            const authorizeUrl = new URL('https://github.com/login/oauth/authorize');
            authorizeUrl.searchParams.set('client_id', clientId);
            authorizeUrl.searchParams.set('redirect_uri', redirectUri);
            authorizeUrl.searchParams.set('scope', OAUTH_SCOPES.join(' '));
            authorizeUrl.searchParams.set('state', state);
            authorizeUrl.searchParams.set('code_challenge', codeChallenge);
            authorizeUrl.searchParams.set('code_challenge_method', 'S256');

            if (!(await openGitHub(signal, authorizeUrl.href))) {
                return;
            }

            stateRef.value = { kind: 'waiting', authorizeUrl: authorizeUrl.href };
            void finish(signal, redirectUri, codeVerifier);
        }

        async function reopen() {
            const current = stateRef.value;
            if (current.kind === 'waiting') {
                await openGitHub(attempt.signal, current.authorizeUrl);
            }
        }

        function cancel() {
            abandon();
            stateRef.value = { kind: 'idle' };
            closePort();
        }

        /**
         * Opens `url` in the system browser: `true` once it is open. When it cannot be, the attempt fails and its port
         * closes, as nothing will come back to it.
         */
        async function openGitHub(signal: AbortSignal, url: string) {
            try {
                await bridge.openExternal(url);
                return !signal.aborted;
            } catch (error) {
                logger.warn('The browser sign-in could not open the browser', { error });
                if (!signal.aborted) {
                    abandon();
                    stateRef.value = { kind: 'failed', failure: 'noBrowser' };
                    closePort();
                }
                return false;
            }
        }

        async function finish(signal: AbortSignal, redirectUri: string, codeVerifier: string) {
            let code: string;
            try {
                ({ code } = await bridge.finishLoopbackSignIn());
            } catch (error) {
                settle(signal, readLoopbackFailure(error));
                return;
            }

            if (signal.aborted) {
                return;
            }

            let response: Response;
            let text: string;
            try {
                response = await browser.fetch(__WORKER_ORIGIN__ + OAUTH_DESKTOP_TOKEN_PATH, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(
                        withUsageStatisticsChoice(browser.localStorage, { code, redirectUri, codeVerifier }),
                    ),
                    signal,
                });
                // Read here too: a connection dropped while the answer arrives rejects the read.
                text = await response.text();
            } catch (error) {
                if (!signal.aborted) {
                    logger.warn('The browser sign-in could not reach the Worker', { error });
                }
                settle(signal, 'offline');
                return;
            }

            const body: unknown = parseJson(text);
            // The Worker answers 502 when GitHub could not be reached or answered nothing it could read.
            if (response.status === 502) {
                settle(signal, 'offline');
                return;
            }

            const grant = response.ok ? readOAuthTokenAnswer(body) : null;
            if (!grant) {
                const error = isPlainObject(body) && typeof body.error === 'string' ? body.error : null;
                logger.warn('The browser sign-in got no token', { status: response.status, error });
                settle(signal, 'failed');
                return;
            }

            if (!hasOAuthScopes(grant.scopes)) {
                settle(signal, 'missingScopes');
                return;
            }

            // Rejects only when abandoned while GitHub was saying whose the token is: then nothing was kept.
            const result = await auth
                .signInWithToken(grant.accessToken, {
                    clientId: null,
                    refreshToken: grant.refreshToken,
                    expiresIn: grant.expiresIn,
                    signal,
                })
                .catch(() => null);
            if (!result?.ok) {
                settle(signal, 'failed');
            }
        }

        /** Ends the attempt with `failure`, unless it was abandoned meanwhile. */
        function settle(signal: AbortSignal, failure: BrowserSignInFailure) {
            if (!signal.aborted) {
                stateRef.value = { kind: 'failed', failure };
            }
        }

        /** Abandons the current attempt; the signal of the next one. */
        function abandon() {
            attempt.abort();
            attempt = new AbortController();
            return attempt.signal;
        }

        function closePort() {
            bridge.cancelLoopbackSignIn().catch((error: unknown) => {
                logger.warn('The browser sign-in could not stop listening for GitHub', { error });
            });
        }

        /** 32 random bytes as base64url: 43 characters, a `state` (`OAUTH_STATE_PATTERN`) or a PKCE verifier alike. */
        function createRandom() {
            const bytes = new Uint8Array(32);
            browser.getRandomValues(bytes);
            return encodeBase64Url(bytes);
        }
    },
});

/** The PKCE `code_challenge` of `verifier` for the method `S256` (RFC 7636): its SHA-256, base64url. */
async function createChallenge(verifier: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    return encodeBase64Url(new Uint8Array(digest));
}

/**
 * The failure `loopback_finish` rejected with. `superseded` answers an attempt githq itself replaced, which is
 * abandoned by then and not heard; should the current one hear it, it is `failed`.
 */
function readLoopbackFailure(error: unknown): BrowserSignInFailure {
    switch (error) {
        case 'denied':
        case 'timedOut':
            return error;
        default:
            return 'failed';
    }
}
