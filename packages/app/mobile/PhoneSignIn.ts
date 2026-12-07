import { OAUTH_PHONE_CALLBACK_URL } from '@githq/github/oauth.js';
import type { Resolved } from '@nzyme/ioc/Injectable.js';
import { defineService } from '@nzyme/ioc/Service.js';
import { Logger } from '@nzyme/logging/Logger.js';
import { assert } from '@nzyme/utils/assert.js';
import { shallowRef } from 'vue';

import { createGitHubAuthorizeUrl } from '@/auth/utils/createGitHubAuthorizeUrl.js';
import { createOAuthSecrets } from '@/auth/utils/createOAuthSecrets.js';
import { NativeBridge, readAuthSessionError } from '@/desktop/NativeBridge.js';
import { NativeSignInExchangeCommand } from '@/desktop/NativeSignInExchangeCommand.js';
import { Browser } from '@/services/Browser.js';

/**
 * Why the phone's sign-in did not end signed in: `denied` — the user declined on GitHub's page (IP5); `offline` —
 * githq's token service or GitHub could not be reached; `missingScopes` — GitHub granted less than githq asks for, so
 * the token was refused; `failed` — anything else (IP6).
 */
export type PhoneSignInFailure = 'denied' | 'offline' | 'missingScopes' | 'failed';

/**
 * Where the phone's sign-in is: `idle` — nothing under way (IP1), also after the user cancelled iOS's alert or sheet;
 * `authorizing` — iOS's alert or sheet is open over the app (IP2, IP3); `exchanging` — the sheet came back and githq
 * trades GitHub's code for a token, then asks GitHub whose it is (IP4); `failed` — the attempt ended without signing in
 * (IP5, IP6). Signed in, the session moves the app on from the sign-in.
 */
export type PhoneSignInState =
    | { readonly kind: 'idle' }
    | { readonly kind: 'authorizing' }
    | { readonly kind: 'exchanging' }
    | { readonly kind: 'failed'; readonly failure: PhoneSignInFailure };

/** The phone app's sign-in with githq's own OAuth App in iOS's sign-in sheet. */
export interface PhoneSignInShape {
    /** Reactive. */
    readonly state: PhoneSignInState;
    /**
     * Signs in through iOS's sign-in sheet; resolves once the attempt ended, however it did. Does nothing while an
     * attempt is under way.
     */
    start(): Promise<void>;
    /** Forgets why the last attempt failed: back to `idle`. Nothing while an attempt is under way. */
    dismiss(): void;
    /**
     * Whether the user dismissed the banner saying the Keychain does not work; reactive. Kept for the app's run, not
     * the sign-in page's: nothing in the run would change what the banner says.
     */
    readonly keychainDismissed: boolean;
    /** Dismisses the Keychain's banner for the rest of the run. */
    dismissKeychain(): void;
}

/**
 * The phone app's sign-in through githq's own OAuth App (mobile D8): GitHub's consent screen in iOS's sign-in sheet
 * (`plugin:auth-session|start`) with {@link OAUTH_PHONE_CALLBACK_URL} as the `redirect_uri`, a random `state` and a PKCE
 * challenge (S256). The sheet catches GitHub's return to that address itself and answers it; its code is traded only
 * when it carries this attempt's `state`, with the verifier only this attempt holds (`NativeSignInExchangeCommand`).
 */
export type PhoneSignIn = Resolved<typeof PhoneSignIn>;
export const PhoneSignIn = defineService({
    name: 'PhoneSignIn',
    deps: {
        bridge: NativeBridge,
        browser: Browser,
        exchange: NativeSignInExchangeCommand,
        logger: Logger,
    },
    setup({ bridge, browser, exchange, logger }): PhoneSignInShape {
        const stateRef = shallowRef<PhoneSignInState>({ kind: 'idle' });
        const keychainDismissedRef = shallowRef(false);

        return {
            get state() {
                return stateRef.value;
            },
            start,
            dismiss,
            get keychainDismissed() {
                return keychainDismissedRef.value;
            },
            dismissKeychain,
        };

        async function start() {
            const current = stateRef.value.kind;
            if (current === 'authorizing' || current === 'exchanging') {
                return;
            }

            const clientId = __GITHUB_CLIENT_ID__;
            assert(clientId !== null, "The mobile build has githq's own OAuth App's client ID");
            stateRef.value = { kind: 'authorizing' };

            const { state, codeVerifier, codeChallenge } = await createOAuthSecrets(browser);
            const authorizeUrl = createGitHubAuthorizeUrl({
                clientId,
                redirectUri: OAUTH_PHONE_CALLBACK_URL,
                state,
                codeChallenge,
            });

            let returned: string;
            try {
                ({ url: returned } = await bridge.startAuthSession(authorizeUrl));
            } catch (error) {
                // The user's own Cancel, in iOS's alert or the sheet: back where they were, with nothing to explain.
                if (readAuthSessionError(error) === 'cancelled') {
                    stateRef.value = { kind: 'idle' };
                    return;
                }

                logger.warn('The phone sign-in could not open the sign-in sheet', { error });
                stateRef.value = { kind: 'failed', failure: 'failed' };
                return;
            }

            const callback = readCallback(returned, state);
            if (!callback.ok) {
                stateRef.value = { kind: 'failed', failure: callback.failure };
                return;
            }

            stateRef.value = { kind: 'exchanging' };
            const result = await exchange({ code: callback.code, redirectUri: OAUTH_PHONE_CALLBACK_URL, codeVerifier });
            stateRef.value = result.ok ? { kind: 'idle' } : { kind: 'failed', failure: result.failure };
        }

        function dismiss() {
            if (stateRef.value.kind === 'failed') {
                stateRef.value = { kind: 'idle' };
            }
        }

        function dismissKeychain() {
            keychainDismissedRef.value = true;
        }

        /**
         * GitHub's code from the address the sheet came back with, only when it is the phone's callback and carries
         * this attempt's `state`. `access_denied`: the user declined on GitHub's page.
         */
        function readCallback(address: string, state: string): PhoneCallback {
            // `URL.parse` only from Safari 18; the app runs on iOS 17.4 too.
            const url = URL.canParse(address) ? new URL(address) : null;
            if (url === null || `${url.origin}${url.pathname}` !== OAUTH_PHONE_CALLBACK_URL) {
                logger.warn('The phone sign-in came back to another address');
                return { ok: false, failure: 'failed' };
            }

            const error = url.searchParams.get('error');
            if (error !== null) {
                if (error === 'access_denied') {
                    return { ok: false, failure: 'denied' };
                }

                logger.warn('GitHub refused the phone sign-in', { error });
                return { ok: false, failure: 'failed' };
            }

            const code = url.searchParams.get('code');
            if (url.searchParams.get('state') !== state || !code) {
                logger.warn('The phone sign-in came back without its state or a code');
                return { ok: false, failure: 'failed' };
            }

            return { ok: true, code };
        }
    },
});

/** What the sheet's address gave: GitHub's code, or why there is none. */
type PhoneCallback =
    | { readonly ok: true; readonly code: string }
    | { readonly ok: false; readonly failure: PhoneSignInFailure };
