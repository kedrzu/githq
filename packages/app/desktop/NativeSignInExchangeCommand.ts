import { hasOAuthScopes, OAUTH_DESKTOP_TOKEN_PATH } from '@githq/github/oauth.js';
import { parseJson } from '@githq/github/utils/parseJson.js';
import { defineCommand } from '@nzyme/ioc/Command.js';
import { Logger } from '@nzyme/logging/Logger.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';

import { AuthStore } from '@/auth/AuthStore.js';
import { readOAuthTokenAnswer } from '@/auth/utils/readOAuthTokenAnswer.js';
import { withUsageStatisticsChoice } from '@/auth/utils/withUsageStatisticsChoice.js';
import { Browser } from '@/services/Browser.js';

/** The code GitHub sent a native app's sign-in back with, and what it was asked with. */
export interface NativeSignInExchangeCommandParams {
    readonly code: string;
    /** The `redirect_uri` the consent screen was opened with: the desktop's loopback port, the phone's callback. */
    readonly redirectUri: string;
    /** The PKCE verifier of the attempt's challenge. */
    readonly codeVerifier: string;
    /** Aborted when the attempt is abandoned: nothing is kept then. */
    readonly signal?: AbortSignal;
}

/**
 * Why the exchange did not sign in: `offline` — githq's Worker or GitHub could not be reached; `missingScopes` — GitHub
 * granted less than githq asks for, so the token was refused; `failed` — anything else, an abandoned attempt too.
 */
export type NativeSignInExchangeCommandFailure = 'offline' | 'missingScopes' | 'failed';

/** Whether the exchange signed in. */
export type NativeSignInExchangeCommandResult =
    | { readonly ok: true }
    | { readonly ok: false; readonly failure: NativeSignInExchangeCommandFailure };

/** Trades a native app's sign-in code for a token and signs in with it. */
export interface NativeSignInExchangeCommandShape {
    (params: NativeSignInExchangeCommandParams): Promise<NativeSignInExchangeCommandResult>;
}

/**
 * The end of a native app's sign-in through githq's own OAuth App, the desktop's and the phone's: the code traded for a
 * token by the Worker ({@link OAUTH_DESKTOP_TOKEN_PATH}) with the verifier only the attempt holds, the token accepted only
 * with every scope githq asks for (`hasOAuthScopes`), and kept with what renews it through `AuthStore.signInWithToken`.
 */
export const NativeSignInExchangeCommand = defineCommand({
    name: 'NativeSignInExchangeCommand',
    deps: {
        auth: AuthStore,
        browser: Browser,
        logger: Logger,
    },
    setup({ auth, browser, logger }): NativeSignInExchangeCommandShape {
        return async ({ code, redirectUri, codeVerifier, signal }) => {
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
                if (!signal?.aborted) {
                    logger.warn('The native sign-in could not reach the Worker', { error });
                }
                return { ok: false, failure: 'offline' };
            }

            const body: unknown = parseJson(text);
            // The Worker answers 502 when GitHub could not be reached or answered nothing it could read.
            if (response.status === 502) {
                return { ok: false, failure: 'offline' };
            }

            const grant = response.ok ? readOAuthTokenAnswer(body) : null;
            if (!grant) {
                const error = isPlainObject(body) && typeof body.error === 'string' ? body.error : null;
                logger.warn('The native sign-in got no token', { status: response.status, error });
                return { ok: false, failure: 'failed' };
            }

            if (!hasOAuthScopes(grant.scopes)) {
                return { ok: false, failure: 'missingScopes' };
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
            return result?.ok ? { ok: true } : { ok: false, failure: 'failed' };
        };
    },
});
