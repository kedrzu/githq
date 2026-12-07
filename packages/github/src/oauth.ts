// The contract between the app and the Worker for GitHub's OAuth web flow (D1) and the refresh of its expiring
// tokens: the Worker's endpoints, the callback route, what `state` may be, the scopes asked for and the credentials
// the app keeps. Both sides import it from here, so the two
// halves of the flow cannot drift apart. The flow itself is described in `packages/worker/src/githubOAuth.ts`.

import oauthClientIds from './oauthClientIds.json' with { type: 'json' };

/**
 * The public client ID of the OAuth App of an environment (`GITHQ_ENV`), or `undefined` for an unknown one. The IDs
 * live in `oauthClientIds.json`, which the desktop app's `build.rs` reads too.
 */
export function getOAuthClientId(env: string | undefined): string | undefined {
    return Object.entries(oauthClientIds).find(([name]) => name === env)?.[1];
}

/** The Worker's endpoint that redirects the browser to GitHub's consent screen: `GET …?state=…`. */
export const OAUTH_AUTHORIZE_PATH = '/api/auth/authorize';

/** The Worker's endpoint that trades the code for a token: `POST` JSON `{ code, redirectUri }`. */
export const OAUTH_TOKEN_PATH = '/api/auth/token';

/**
 * The Worker's endpoint that trades the code of a native app's browser sign-in for a token, the desktop's and the
 * iPhone's: `POST` JSON `{ code, redirectUri, codeVerifier, telemetry? }`, answering an {@link OAuthTokenExchangeResult}.
 * `redirectUri` must be where GitHub sent the code: the desktop's loopback listener,
 * `http://127.0.0.1:<port>/auth/callback` (a port of 1024–65535), or {@link OAUTH_PHONE_CALLBACK_URL}. `codeVerifier`
 * must be the PKCE verifier (43–128 characters of `A–Z a–z 0–9 . _ ~ -`, RFC 7636). Anything else answers `400` before
 * GitHub is asked. Answers CORS like {@link OAUTH_REFRESH_PATH}, for the apps' webviews: a code is useless without the
 * verifier only its caller holds.
 */
export const OAUTH_DESKTOP_TOKEN_PATH = '/api/auth/desktop/token';

/**
 * The Worker's endpoint that trades a refresh token for a new access token and a new refresh token, which needs the
 * client secret: `POST` JSON `{ refreshToken }`, answering an {@link OAuthTokenExchangeResult}. GitHub's OAuth App
 * tokens expire after 8 hours; once refreshed, the old access and refresh tokens stop working. A refresh token GitHub
 * no longer accepts answers `400` with `error: 'bad_refresh_token'`: the user has to sign in again. Answers CORS like
 * {@link OAUTH_REVOKE_PATH}, for the desktop app's webview: it can only refresh a refresh token the caller holds.
 */
export const OAUTH_REFRESH_PATH = '/api/auth/refresh';

/**
 * The Worker's endpoint that revokes a token at GitHub, which only the client secret can: `POST` JSON `{ token }`, `204`
 * whether GitHub still knew the token or not. The app calls it on signing out, so tokens do not pile up past GitHub's
 * ten per user and OAuth App, past which every new sign-in revokes another device's. It answers CORS, like
 * {@link OAUTH_REFRESH_PATH}, for the desktop app's webview: it can only revoke a token the caller already holds.
 */
export const OAUTH_REVOKE_PATH = '/api/auth/revoke';

/**
 * The Worker's endpoint that redirects the browser to GitHub's page of githq's OAuth App
 * (`github.com/settings/connections/applications/<client id>`), where the user requests an organisation's
 * approval of githq with one click (G5, D14): `GET`, opened in a new tab.
 */
export const OAUTH_APPROVAL_PATH = '/api/auth/approval';

/**
 * The Worker's endpoint that starts GitHub's Device Flow for an organisation's own OAuth App, which GitHub sends no
 * CORS for: `POST` JSON `{ clientId }`, answering an {@link OAuthDeviceCode}. An ID that is not
 * an {@link OAUTH_APP_CLIENT_ID_PATTERN} match answers `400` `invalid_request`; an app GitHub does not know, or one
 * with the Device Flow off, answers `error: 'unknown_app'`.
 */
export const OAUTH_DEVICE_CODE_PATH = '/api/auth/device/code';

/**
 * The Worker's endpoint that polls GitHub's Device Flow: `POST` JSON `{ clientId, deviceCode, telemetry? }`,
 * answering an {@link OAuthTokenExchangeResult} once the user approved, or an {@link OAuthDevicePending} while they
 * have not. Failures answer an {@link OAuthErrorBody} with {@link OAuthDeviceFailureCode}.
 */
export const OAUTH_DEVICE_TOKEN_PATH = '/api/auth/device/token';

/** What `POST` {@link OAUTH_DEVICE_CODE_PATH} answers on success. */
export interface OAuthDeviceCode {
    deviceCode: string;
    /** The code the user types at {@link verificationUri}. */
    userCode: string;
    verificationUri: string;
    /** Seconds until the device code expires. */
    expiresIn: number;
    /** The least seconds to wait between polls. */
    interval: number;
}

/** What `POST` {@link OAUTH_DEVICE_TOKEN_PATH} answers while the user has not approved yet. */
export interface OAuthDevicePending {
    /** `slowDown` asks for a longer wait between polls, `interval` being the new one. */
    status: 'pending' | 'slowDown';
    /** Seconds to wait before polling again, when GitHub changed it. */
    interval?: number;
}

/** The `error` codes of the Device Flow endpoints beyond the generic Worker ones. */
export type OAuthDeviceFailureCode = 'unknown_app' | 'expired_token' | 'access_denied';

/**
 * What an organisation's own OAuth App's client ID looks like: `Ov23` and 16 letters or digits, or the 20 lowercase
 * hex characters of older apps. GitHub App IDs (`Iv1.…`) and client secrets do not match. Examples both this
 * check and the desktop app's Rust one are tested against: `oauthClientIdExamples.json`.
 */
export const OAUTH_APP_CLIENT_ID_PATTERN = /^(?:Ov23[A-Za-z0-9]{16}|[0-9a-f]{20})$/;

/**
 * Whether a string is the client ID of an OAuth App.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function isOAuthAppClientId(value: string): boolean {
    return OAUTH_APP_CLIENT_ID_PATTERN.test(value);
}

/** The app's route GitHub sends the browser back to; it must match the OAuth App's registered callback URL. */
export const OAUTH_CALLBACK_PATH = '/auth/callback';

/**
 * Where GitHub returns the iPhone app's sign-in. iOS's sign-in sheet (`ASWebAuthenticationSession` with
 * `Callback.https`) catches this address itself and never loads it, so it is the same in every environment, the
 * development one included. Both OAuth Apps register it as a callback URL, and githq.dev names the app under
 * `webcredentials` in its `apple-app-site-association`, without which iOS refuses an HTTPS callback.
 */
export const OAUTH_PHONE_CALLBACK_URL = 'https://githq.dev/auth/phone/callback';

/**
 * What the app may send as `state`: base64url or hex, long enough to be random and short enough to be a sane
 * query parameter. It is echoed to GitHub and back, so nothing else gets near a URL.
 */
export const OAUTH_STATE_PATTERN = /^[\w-]{16,128}$/;

/**
 * The cookie that tells the Worker a visitor has signed in to githq, so `/` serves the app instead of the
 * landing page. A UI hint only: it holds no token and nothing that identifies anyone, and it authorizes nothing
 * (the token stays in the browser's `localStorage`). The app sets it while a token is stored and clears it
 * otherwise; the Worker only checks that `name=value` is there.
 */
export const SIGNED_IN_HINT_COOKIE = {
    name: 'githq_signed_in',
    value: '1',
    /** A year, in seconds. */
    maxAgeSeconds: 31_536_000,
} as const;

/** The scopes githq asks GitHub for (D3): `repo` for issues, `project` for Projects v2, `read:org` for the user's organisations. */
export const OAUTH_SCOPES = ['repo', 'project', 'read:org'] as const;

/** What `POST` {@link OAUTH_TOKEN_PATH} and `POST` {@link OAUTH_REFRESH_PATH} answer on success. */
export interface OAuthTokenExchangeResult {
    accessToken: string;
    /** The token that gets a new access token once this one expires; `null` when GitHub sent none (a token that never expires). */
    refreshToken: string | null;
    /** Seconds until the access token expires, as GitHub sends it; `null` when it never expires. */
    expiresIn: number | null;
    /** The scopes GitHub actually granted, which the user may have narrowed on the consent screen. */
    scopes: string[];
}

/**
 * What the app keeps to call GitHub: the access token and what it takes to renew it. A pasted development token has
 * neither a refresh token nor an expiry, and is never refreshed.
 */
export interface OAuthCredentials {
    accessToken: string;
    refreshToken: string | null;
    /** When the access token expires, in epoch milliseconds; `null` when it never does. */
    expiresAt: number | null;
    /** The client ID of the organisation's own OAuth App the token came from; `null` for githq's own app. */
    clientId: string | null;
}

/** What every Worker auth endpoint answers on failure: a code (GitHub's own, when it is GitHub's error) and why. */
export interface OAuthErrorBody {
    error: string;
    description?: string;
}

/** Each scope of {@link OAUTH_SCOPES} with the broader scopes GitHub may grant instead, which include it. */
const ACCEPTED_SCOPES: Record<(typeof OAUTH_SCOPES)[number], readonly string[]> = {
    repo: ['repo'],
    project: ['project'],
    'read:org': ['read:org', 'write:org', 'admin:org'],
};

/**
 * Whether the scopes GitHub granted cover every scope githq asked for — the user may narrow them on the
 * consent screen, and githq cannot work without any of them.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function hasOAuthScopes(granted: readonly string[]): boolean {
    return OAUTH_SCOPES.every(scope => ACCEPTED_SCOPES[scope].some(accepted => granted.includes(accepted)));
}
