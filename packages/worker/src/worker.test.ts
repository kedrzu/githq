import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test';
import type { Mock } from 'bun:test';

import {
    OAUTH_APPROVAL_PATH,
    OAUTH_AUTHORIZE_PATH,
    OAUTH_CALLBACK_PATH,
    OAUTH_DESKTOP_TOKEN_PATH,
    OAUTH_DEVICE_CODE_PATH,
    OAUTH_DEVICE_TOKEN_PATH,
    OAUTH_REFRESH_PATH,
    OAUTH_REVOKE_PATH,
    OAUTH_SCOPES,
    OAUTH_TOKEN_PATH,
} from '@githq/github/oauth.js';
import type {
    OAuthDeviceCode,
    OAuthDevicePending,
    OAuthErrorBody,
    OAuthTokenExchangeResult,
} from '@githq/github/oauth.js';
import { MOBILE_USAGE_CLIENT, USAGE_CLIENT_FIELD } from '@githq/github/usageStatistics.js';
import { GITHUB_CLIENT_SECRET } from '@githq/secrets/secrets.js';
import { RuntimeConfig } from '@nzyme/config/RuntimeConfig.js';

import worker from './worker.js';
import { getWorkerContainer } from './workerContainer.js';
import type { AnalyticsEngineDataPoint, WorkerEnv } from './WorkerEnv.js';

// GitHub is the system boundary: its token endpoint is a stubbed global `fetch`. Every console call and
// every answer the Worker gives is captured, so each test also proves that the client secret never leaves
// the Worker, that no code or PKCE verifier is ever answered back, and that no code, verifier, device code, user code,
// token or refresh token ever reaches a log.

const ORIGIN = 'https://githq.test';
const CALLBACK = `${ORIGIN}${OAUTH_CALLBACK_PATH}`;
const STATE = 'q3V9-x_2LmZtR8wKpY4sNa';
const CODE = 'c0de4f1e2d3c4b5a6978';
const TOKEN = 'gho_TheAccessToken0123456789';
const REFRESH_TOKEN = 'ghr_TheRefreshToken0123456789';
const NEW_TOKEN = 'gho_TheRefreshedAccessToken0123';
const NEW_REFRESH_TOKEN = 'ghr_TheNewRefreshToken0123456789';
const CLIENT_SECRET = 'the-client-secret-value';
/** The desktop app's loopback callback and the PKCE verifier of its browser sign-in. */
const DESKTOP_CALLBACK = 'http://127.0.0.1:53682/auth/callback';
/** Spelled out rather than imported: the iPhone app and both OAuth Apps rely on this exact address. */
const PHONE_CALLBACK = 'https://githq.dev/auth/phone/callback';
const CODE_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk.~';
/** An organisation's own OAuth App, which the user names in the Device Flow. */
const ORG_CLIENT_ID = 'Ov23liOrgApp0123456A';
const DEVICE_CODE = '3584d83530557fdd1f46af8289938c8ef79f9dc5';
const USER_CODE = 'WDJB-MJHT';
const DEVICE_TOKEN = 'gho_TheDeviceAccessToken01234567';
/** `e2e-client:the-client-secret-value`, as GitHub's Basic auth wants it. */
const CLIENT_BASIC_AUTH = `Basic ${btoa(`e2e-client:${CLIENT_SECRET}`)}`;
const ENV: WorkerEnv = {
    ASSETS: { fetch: () => Promise.resolve(new Response('asset')) },
    GITHQ_ENV: 'e2e',
    GITHUB_CLIENT_SECRET: CLIENT_SECRET,
};

let github: Mock<typeof fetch>;
let logged: string[];
let answered: string[];

beforeEach(() => {
    github = spyOn(globalThis, 'fetch');
    logged = [];
    answered = [];
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
        spyOn(console, level).mockImplementation(captureLog);
    }
});

afterEach(() => {
    mock.restore();
    for (const answer of answered) {
        expect(answer).not.toContain(CLIENT_SECRET);
        expect(answer).not.toContain(CODE);
        expect(answer).not.toContain(CODE_VERIFIER);
    }
    for (const line of logged) {
        expect(line).not.toContain(CLIENT_SECRET);
        expect(line).not.toContain(CODE);
        expect(line).not.toContain(CODE_VERIFIER);
        for (const token of [
            TOKEN,
            REFRESH_TOKEN,
            NEW_TOKEN,
            NEW_REFRESH_TOKEN,
            DEVICE_CODE,
            USER_CODE,
            DEVICE_TOKEN,
        ]) {
            expect(line).not.toContain(token);
        }
    }
});

function captureLog(...args: unknown[]) {
    logged.push(args.map(String).join(' '));
}

function githubAnswers(body: string, init?: ResponseInit) {
    github.mockResolvedValue(new Response(body, { headers: { 'content-type': 'application/json' }, ...init }));
}

function tokenRequest(body: unknown, init?: RequestInit) {
    return new Request(`${ORIGIN}${OAUTH_TOKEN_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        ...init,
    });
}

/** The Worker's answer, recorded whole (headers and body) for the checks in `afterEach`. */
async function call(request: Request, env: WorkerEnv = ENV) {
    const response = await worker.fetch(request, env);
    const headers = [...response.headers].map(([name, value]) => `${name}: ${value}`).join('\n');
    answered.push(`${headers}\n${await response.clone().text()}`);
    return response;
}

describe('GET /api/auth/authorize', () => {
    test('redirects to GitHub with the client ID, this origin’s callback, the scopes and the state', async () => {
        const response = await call(new Request(`${ORIGIN}${OAUTH_AUTHORIZE_PATH}?state=${STATE}`));

        expect(response.status).toBe(302);
        expect(response.headers.get('cache-control')).toBe('no-store');
        const location = new URL(response.headers.get('location') ?? '');
        expect(location.origin + location.pathname).toBe('https://github.com/login/oauth/authorize');
        expect(Object.fromEntries(location.searchParams)).toEqual({
            client_id: 'e2e-client',
            redirect_uri: CALLBACK,
            scope: OAUTH_SCOPES.join(' '),
            state: STATE,
        });
    });

    test('rejects a missing, short, long or odd state', async () => {
        for (const query of ['', '?state=', '?state=short', `?state=${'a'.repeat(129)}`, `?state=${STATE}%20x`]) {
            const response = await call(new Request(`${ORIGIN}${OAUTH_AUTHORIZE_PATH}${query}`));

            expect({ query, status: response.status }).toEqual({ query, status: 400 });
            expect(response.headers.get('location')).toBeNull();
            expect(await response.json()).toMatchObject({ error: 'invalid_state' } satisfies OAuthErrorBody);
        }
    });
});

test('GET /api/auth/approval redirects to GitHub’s page of the OAuth App, where an organisation’s approval is requested', async () => {
    const response = await call(new Request(`${ORIGIN}${OAUTH_APPROVAL_PATH}`));

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://github.com/settings/connections/applications/e2e-client');
    expect((await call(new Request(`${ORIGIN}${OAUTH_APPROVAL_PATH}`), { ASSETS: ENV.ASSETS })).status).toBe(500);
    expect(github).not.toHaveBeenCalled();
});

describe('POST /api/auth/token', () => {
    test('trades the code for a token, its refresh token and expiry, and the scopes GitHub granted', async () => {
        githubAnswers(
            JSON.stringify({
                access_token: TOKEN,
                expires_in: 28800,
                refresh_token: REFRESH_TOKEN,
                refresh_token_expires_in: 15811200,
                token_type: 'bearer',
                scope: 'project,read:org,repo',
            }),
        );

        const response = await call(tokenRequest({ code: CODE, redirectUri: CALLBACK }));

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({
            accessToken: TOKEN,
            refreshToken: REFRESH_TOKEN,
            expiresIn: 28800,
            scopes: ['project', 'read:org', 'repo'],
        } satisfies OAuthTokenExchangeResult);

        expect(github).toHaveBeenCalledTimes(1);
        const [url, init] = github.mock.calls[0] ?? [];
        expect(url).toBe('https://github.com/login/oauth/access_token');
        expect(init?.method).toBe('POST');
        expect(new Headers(init?.headers).get('accept')).toBe('application/json');
        const body = init?.body;
        expect(Object.fromEntries(body instanceof URLSearchParams ? body : [])).toEqual({
            client_id: 'e2e-client',
            client_secret: 'the-client-secret-value',
            code: CODE,
            redirect_uri: CALLBACK,
        });
    });

    test('answers no refresh token and no expiry for a token that never expires', async () => {
        githubAnswers(JSON.stringify({ access_token: TOKEN, token_type: 'bearer', scope: 'repo' }));

        const response = await call(tokenRequest({ code: CODE, redirectUri: CALLBACK }));

        expect(await response.json()).toEqual({
            accessToken: TOKEN,
            refreshToken: null,
            expiresIn: null,
            scopes: ['repo'],
        } satisfies OAuthTokenExchangeResult);
    });

    test('turns GitHub’s 200 error answer into a 400, never a token', async () => {
        githubAnswers(
            JSON.stringify({
                error: 'bad_verification_code',
                error_description: 'The code passed is incorrect or expired.',
            }),
        );

        const response = await call(tokenRequest({ code: CODE, redirectUri: CALLBACK }));

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
            error: 'bad_verification_code',
            description: 'The code passed is incorrect or expired.',
        } satisfies OAuthErrorBody);
    });

    test('answers 502 when GitHub is unreachable or answers garbage', async () => {
        const failures: (() => void)[] = [
            () => github.mockRejectedValue(new TypeError('fetch failed')),
            () => githubAnswers('<html>Unicorn!</html>', { status: 503, headers: { 'content-type': 'text/html' } }),
            () => githubAnswers('not json'),
            () => githubAnswers('[]'),
            () => githubAnswers(JSON.stringify({ token_type: 'bearer', scope: 'repo' })),
        ];

        for (const [index, fail] of failures.entries()) {
            fail();
            const response = await call(tokenRequest({ code: CODE, redirectUri: CALLBACK }));

            expect({ index, status: response.status }).toEqual({ index, status: 502 });
            expect(await response.json()).not.toHaveProperty('accessToken');
        }
    });

    test('exchanges a code only for this origin’s callback', async () => {
        for (const redirectUri of [
            undefined,
            'https://evil.test/auth/callback',
            `${ORIGIN}/auth/callback/../../evil`,
            `${ORIGIN}/other`,
            `http://githq.test/auth/callback`,
            `${CALLBACK}?next=https://evil.test`,
        ]) {
            const response = await call(tokenRequest({ code: CODE, redirectUri }));

            expect({ redirectUri, status: response.status }).toEqual({ redirectUri, status: 400 });
            expect(await response.json()).toMatchObject({ error: 'invalid_redirect_uri' } satisfies OAuthErrorBody);
        }
        expect(github).not.toHaveBeenCalled();
    });

    test('rejects anything but a JSON POST with a code', async () => {
        const requests: [Request, number][] = [
            [new Request(`${ORIGIN}${OAUTH_TOKEN_PATH}?code=${CODE}`), 405],
            [tokenRequest({ code: CODE, redirectUri: CALLBACK }, { headers: { 'content-type': 'text/plain' } }), 415],
            [
                new Request(`${ORIGIN}${OAUTH_TOKEN_PATH}`, {
                    method: 'POST',
                    body: new URLSearchParams({ code: CODE, redirectUri: CALLBACK }),
                }),
                415,
            ],
            [tokenRequest({ redirectUri: CALLBACK }), 400],
            [tokenRequest({ code: 42, redirectUri: CALLBACK }), 400],
            [tokenRequest(null), 400],
            [tokenRequest(undefined, { body: '{"code":' }), 400],
        ];

        for (const [request, status] of requests) {
            const response = await call(request);

            expect(response.status).toBe(status);
            expect(response.headers.get('cache-control')).toBe('no-store');
        }
        expect(github).not.toHaveBeenCalled();
    });
});

function desktopTokenRequest(body: unknown, init?: RequestInit) {
    return new Request(`${ORIGIN}${OAUTH_DESKTOP_TOKEN_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'tauri://localhost' },
        body: JSON.stringify(body),
        ...init,
    });
}

describe('POST /api/auth/desktop/token', () => {
    const exchange = { code: CODE, redirectUri: DESKTOP_CALLBACK, codeVerifier: CODE_VERIFIER };

    test('trades the code for a token with the client secret and the PKCE verifier, answering CORS', async () => {
        githubAnswers(
            JSON.stringify({
                access_token: TOKEN,
                expires_in: 28800,
                refresh_token: REFRESH_TOKEN,
                refresh_token_expires_in: 15811200,
                token_type: 'bearer',
                scope: 'project,read:org,repo',
            }),
        );

        const response = await call(desktopTokenRequest(exchange));

        expect(response.status).toBe(200);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({
            accessToken: TOKEN,
            refreshToken: REFRESH_TOKEN,
            expiresIn: 28800,
            scopes: ['project', 'read:org', 'repo'],
        } satisfies OAuthTokenExchangeResult);
        expect(sentToGitHub()).toEqual({
            url: 'https://github.com/login/oauth/access_token',
            accept: 'application/json',
            form: {
                client_id: 'e2e-client',
                client_secret: CLIENT_SECRET,
                code: CODE,
                redirect_uri: DESKTOP_CALLBACK,
                code_verifier: CODE_VERIFIER,
            },
        });
    });

    test('accepts the lowest and highest unprivileged ports and the shortest and longest verifiers', async () => {
        for (const body of [
            { ...exchange, redirectUri: 'http://127.0.0.1:1024/auth/callback', codeVerifier: 'a'.repeat(43) },
            { ...exchange, redirectUri: 'http://127.0.0.1:65535/auth/callback', codeVerifier: 'a'.repeat(128) },
        ]) {
            githubAnswers(JSON.stringify({ access_token: TOKEN, scope: 'repo' }));

            const response = await call(desktopTokenRequest(body));

            expect({ body, status: response.status }).toEqual({ body, status: 200 });
        }
        expect(github).toHaveBeenCalledTimes(2);
    });

    test('trades the iPhone app’s code returned to its fixed address, forwarding that address to GitHub', async () => {
        githubAnswers(JSON.stringify({ access_token: TOKEN, scope: 'repo' }));

        const response = await call(desktopTokenRequest({ ...exchange, redirectUri: PHONE_CALLBACK }));

        expect(response.status).toBe(200);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        expect(sentToGitHub()).toMatchObject({ form: { redirect_uri: PHONE_CALLBACK, code_verifier: CODE_VERIFIER } });
    });

    test('turns GitHub’s refusal of the code or verifier into a 400 with CORS, never a token', async () => {
        githubAnswers(
            JSON.stringify({
                error: 'bad_verification_code',
                error_description: 'The code passed is incorrect or expired.',
            }),
        );

        const response = await call(desktopTokenRequest(exchange));

        expect(response.status).toBe(400);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        expect(await response.json()).toEqual({
            error: 'bad_verification_code',
            description: 'The code passed is incorrect or expired.',
        } satisfies OAuthErrorBody);
    });

    test('exchanges a code only for a loopback callback on an unprivileged port or exactly the phone’s address', async () => {
        for (const redirectUri of [
            undefined,
            42,
            CALLBACK,
            'http://localhost:53682/auth/callback',
            'http://[::1]:53682/auth/callback',
            'https://127.0.0.1:53682/auth/callback',
            'http://127.0.0.1/auth/callback',
            'http://127.0.0.1:80/auth/callback',
            'http://127.0.0.1:1023/auth/callback',
            'http://127.0.0.1:01024/auth/callback',
            'http://127.0.0.1:65536/auth/callback',
            'http://127.0.0.1:99999/auth/callback',
            'http://127.0.0.1:53682/auth/other',
            'http://127.0.0.1:53682/auth/callback/',
            'http://127.0.0.1:53682/',
            `${DESKTOP_CALLBACK}?next=https://evil.test`,
            `${DESKTOP_CALLBACK}#fragment`,
            'http://127.0.0.1:53682@evil.test/auth/callback',
            'http://githq.dev/auth/phone/callback',
            'https://evil.test/auth/phone/callback',
            'https://dev.githq.dev/auth/phone/callback',
            'https://githq.dev:443/auth/phone/callback',
            'https://GITHQ.dev/auth/phone/callback',
            'https://githq.dev/auth/callback',
            'https://githq.dev/auth/phone/other',
            `${PHONE_CALLBACK}/`,
            `${PHONE_CALLBACK}?next=https://evil.test`,
            `${PHONE_CALLBACK}#fragment`,
            'https://githq.dev@evil.test/auth/phone/callback',
        ]) {
            const response = await call(desktopTokenRequest({ ...exchange, redirectUri }));

            expect({ redirectUri, status: response.status }).toEqual({ redirectUri, status: 400 });
            expect(response.headers.get('access-control-allow-origin')).toBe('*');
            expect(await response.json()).toMatchObject({ error: 'invalid_redirect_uri' } satisfies OAuthErrorBody);
        }
        expect(github).not.toHaveBeenCalled();
    });

    test('refuses a missing, short, long or odd verifier, a missing code and anything but JSON, without asking GitHub', async () => {
        const requests: [Request, number][] = [
            [desktopTokenRequest({ ...exchange, codeVerifier: undefined }), 400],
            [desktopTokenRequest({ ...exchange, codeVerifier: '' }), 400],
            [desktopTokenRequest({ ...exchange, codeVerifier: 'a'.repeat(42) }), 400],
            [desktopTokenRequest({ ...exchange, codeVerifier: 'a'.repeat(129) }), 400],
            [desktopTokenRequest({ ...exchange, codeVerifier: `${'a'.repeat(42)}+` }), 400],
            [desktopTokenRequest({ ...exchange, codeVerifier: `${'a'.repeat(42)}/` }), 400],
            [desktopTokenRequest({ ...exchange, codeVerifier: `${'a'.repeat(42)} ` }), 400],
            [desktopTokenRequest({ ...exchange, codeVerifier: `${'a'.repeat(42)}=` }), 400],
            [desktopTokenRequest({ ...exchange, codeVerifier: 42 }), 400],
            [desktopTokenRequest({ ...exchange, code: undefined }), 400],
            [desktopTokenRequest({ ...exchange, code: '' }), 400],
            [desktopTokenRequest({ ...exchange, code: 'c'.repeat(257) }), 400],
            [desktopTokenRequest(null), 400],
            [desktopTokenRequest(undefined, { body: '{"code":' }), 400],
            [desktopTokenRequest(exchange, { headers: { 'content-type': 'text/plain' } }), 415],
            [new Request(`${ORIGIN}${OAUTH_DESKTOP_TOKEN_PATH}`), 405],
        ];

        for (const [index, [request, status]] of requests.entries()) {
            const response = await call(request);

            expect({ index, status: response.status }).toEqual({ index, status });
            expect(response.headers.get('access-control-allow-origin')).toBe('*');
            expect(response.headers.get('cache-control')).toBe('no-store');
        }
        expect(github).not.toHaveBeenCalled();
    });
});

function refreshRequest(body: unknown, init?: RequestInit) {
    return new Request(`${ORIGIN}${OAUTH_REFRESH_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'tauri://localhost' },
        body: JSON.stringify(body),
        ...init,
    });
}

describe('POST /api/auth/refresh', () => {
    test('trades the refresh token for new tokens with the OAuth App’s credentials, the token in the body only', async () => {
        githubAnswers(
            JSON.stringify({
                access_token: NEW_TOKEN,
                expires_in: 28800,
                refresh_token: NEW_REFRESH_TOKEN,
                refresh_token_expires_in: 15811200,
                token_type: 'bearer',
                scope: 'project,read:org,repo',
            }),
        );

        const response = await call(refreshRequest({ refreshToken: REFRESH_TOKEN }));

        expect(response.status).toBe(200);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({
            accessToken: NEW_TOKEN,
            refreshToken: NEW_REFRESH_TOKEN,
            expiresIn: 28800,
            scopes: ['project', 'read:org', 'repo'],
        } satisfies OAuthTokenExchangeResult);

        expect(github).toHaveBeenCalledTimes(1);
        const [url, init] = github.mock.calls[0] ?? [];
        expect(url).toBe('https://github.com/login/oauth/access_token');
        expect(init?.method).toBe('POST');
        const body = init?.body;
        expect(Object.fromEntries(body instanceof URLSearchParams ? body : [])).toEqual({
            client_id: 'e2e-client',
            client_secret: 'the-client-secret-value',
            grant_type: 'refresh_token',
            refresh_token: REFRESH_TOKEN,
        });
    });

    test('answers a refresh token GitHub no longer accepts as bad_refresh_token, unlike GitHub being unreachable', async () => {
        githubAnswers(
            JSON.stringify({
                error: 'bad_refresh_token',
                error_description: 'The refresh token passed is incorrect or expired.',
            }),
        );

        const refused = await call(refreshRequest({ refreshToken: REFRESH_TOKEN }));

        expect(refused.status).toBe(400);
        expect(refused.headers.get('access-control-allow-origin')).toBe('*');
        expect(await refused.json()).toEqual({
            error: 'bad_refresh_token',
            description: 'The refresh token passed is incorrect or expired.',
        } satisfies OAuthErrorBody);

        github.mockRejectedValue(new TypeError('fetch failed'));

        const unreachable = await call(refreshRequest({ refreshToken: REFRESH_TOKEN }));

        expect(unreachable.status).toBe(502);
        expect(unreachable.headers.get('access-control-allow-origin')).toBe('*');
        expect(await unreachable.json()).toEqual({ error: 'github_unreachable' } satisfies OAuthErrorBody);
    });

    test('answers the desktop app’s CORS preflight', async () => {
        const response = await call(
            new Request(`${ORIGIN}${OAUTH_REFRESH_PATH}`, {
                method: 'OPTIONS',
                headers: {
                    origin: 'tauri://localhost',
                    'access-control-request-method': 'POST',
                    'access-control-request-headers': 'content-type',
                },
            }),
        );

        expect(response.status).toBe(204);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        expect(response.headers.get('access-control-allow-methods')).toContain('POST');
        expect(response.headers.get('access-control-allow-headers')).toContain('content-type');
        expect(github).not.toHaveBeenCalled();
    });

    test('refuses anything but a JSON POST of a refresh token, without asking GitHub', async () => {
        const requests: [Request, number][] = [
            [new Request(`${ORIGIN}${OAUTH_REFRESH_PATH}`), 405],
            [refreshRequest({ refreshToken: REFRESH_TOKEN }, { headers: { 'content-type': 'text/plain' } }), 415],
            [refreshRequest({}), 400],
            [refreshRequest({ refreshToken: '' }), 400],
            [refreshRequest({ refreshToken: TOKEN }), 400],
            [refreshRequest({ token: REFRESH_TOKEN }), 400],
            [refreshRequest({ refreshToken: `ghr_${'a'.repeat(252)}` }), 400],
            [refreshRequest({ refreshToken: 'ghr_with spaces' }), 400],
            [refreshRequest(undefined, { body: 'not json' }), 400],
        ];

        for (const [index, [request, status]] of requests.entries()) {
            const response = await call(request);

            expect({ index, status: response.status }).toEqual({ index, status });
            expect(response.headers.get('access-control-allow-origin')).toBe('*');
        }
        expect(github).not.toHaveBeenCalled();
    });
});

function revokeRequest(body: unknown, init?: RequestInit) {
    return new Request(`${ORIGIN}${OAUTH_REVOKE_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'tauri://localhost' },
        body: JSON.stringify(body),
        ...init,
    });
}

describe('POST /api/auth/revoke', () => {
    test('revokes the token at GitHub with the OAuth App’s credentials, the token in the body only', async () => {
        github.mockResolvedValue(new Response(null, { status: 204 }));

        const response = await call(revokeRequest({ token: TOKEN }));

        expect(response.status).toBe(204);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        expect(github).toHaveBeenCalledTimes(1);
        const [url, init] = github.mock.calls[0] ?? [];
        expect(url).toBe('https://api.github.com/applications/e2e-client/token');
        expect(typeof url === 'string' ? url : '').not.toContain(TOKEN);
        expect(init?.method).toBe('DELETE');
        expect(new Headers(init?.headers).get('authorization')).toBe(CLIENT_BASIC_AUTH);
        expect(new Headers(init?.headers).get('user-agent')).not.toBeNull();
        expect(typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body).toEqual({ access_token: TOKEN });
    });

    test('revokes an expiring token as well, whose prefix may be ghu_', async () => {
        github.mockResolvedValue(new Response(null, { status: 204 }));

        const response = await call(revokeRequest({ token: 'ghu_AnExpiringAccessToken0123' }));

        expect(response.status).toBe(204);
        expect(github).toHaveBeenCalledTimes(1);
    });

    test('answers the same for a token GitHub no longer knows, so it tells no one whether a token is alive', async () => {
        github.mockResolvedValue(new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 }));

        const response = await call(revokeRequest({ token: TOKEN }));

        expect(response.status).toBe(204);
    });

    test('answers 502 when GitHub refuses or cannot be reached', async () => {
        github.mockResolvedValueOnce(new Response('{"message":"Validation Failed"}', { status: 422 }));
        github.mockRejectedValueOnce(new TypeError('network down'));

        for (const error of ['github_bad_response', 'github_unreachable']) {
            const response = await call(revokeRequest({ token: TOKEN }));

            expect(response.status).toBe(502);
            expect(response.headers.get('access-control-allow-origin')).toBe('*');
            expect(await response.json()).toMatchObject({ error } satisfies OAuthErrorBody);
        }
    });

    test('answers the desktop app’s CORS preflight', async () => {
        const response = await call(
            new Request(`${ORIGIN}${OAUTH_REVOKE_PATH}`, {
                method: 'OPTIONS',
                headers: {
                    origin: 'tauri://localhost',
                    'access-control-request-method': 'POST',
                    'access-control-request-headers': 'content-type',
                },
            }),
        );

        expect(response.status).toBe(204);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        expect(response.headers.get('access-control-allow-methods')).toContain('POST');
        expect(response.headers.get('access-control-allow-headers')).toContain('content-type');
        expect(github).not.toHaveBeenCalled();
    });

    test('refuses anything but a JSON POST of an OAuth App token, without asking GitHub', async () => {
        const requests = [
            new Request(`${ORIGIN}${OAUTH_REVOKE_PATH}`),
            revokeRequest({ token: TOKEN }, { headers: { 'content-type': 'text/plain' } }),
            revokeRequest({}),
            revokeRequest({ token: '' }),
            revokeRequest({ token: 'ghp_APersonalAccessToken0123' }),
            revokeRequest({ token: `gho_${'a'.repeat(252)}` }),
            revokeRequest({ token: 'gho_with spaces' }),
            new Request(`${ORIGIN}${OAUTH_REVOKE_PATH}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: 'not json',
            }),
        ];

        for (const request of requests) {
            const response = await call(request);

            expect(response.status).toBeGreaterThanOrEqual(400);
            expect(response.status).toBeLessThan(500);
        }
        expect(github).not.toHaveBeenCalled();
    });
});

describe('POST /api/auth/device/code', () => {
    test('starts the Device Flow for the organisation’s app with githq’s scopes and no secret, even unconfigured', async () => {
        for (const env of [ENV, { ASSETS: ENV.ASSETS }]) {
            github.mockReset();
            githubAnswers(
                JSON.stringify({
                    device_code: DEVICE_CODE,
                    user_code: USER_CODE,
                    verification_uri: 'https://github.com/login/device',
                    expires_in: 899,
                    interval: 5,
                }),
            );

            const response = await call(deviceCodeRequest({ clientId: ORG_CLIENT_ID }), env);

            expect(response.status).toBe(200);
            expect(response.headers.get('cache-control')).toBe('no-store');
            expect(await response.json()).toEqual({
                deviceCode: DEVICE_CODE,
                userCode: USER_CODE,
                verificationUri: 'https://github.com/login/device',
                expiresIn: 899,
                interval: 5,
            } satisfies OAuthDeviceCode);
            expect(sentToGitHub()).toEqual({
                url: 'https://github.com/login/device/code',
                accept: 'application/json',
                form: { client_id: ORG_CLIENT_ID, scope: OAUTH_SCOPES.join(' ') },
            });
        }
    });

    test('forwards nothing but an OAuth App’s client ID', async () => {
        for (const clientId of [
            undefined,
            42,
            '',
            'e2e-client',
            'Iv1.0123456789abcdef',
            `${ORG_CLIENT_ID}x`,
            'Ov23li/../../evil00',
            CLIENT_SECRET,
        ]) {
            const response = await call(deviceCodeRequest({ clientId }));

            expect({ clientId, status: response.status }).toEqual({ clientId, status: 400 });
            expect(await response.json()).toMatchObject({ error: 'invalid_request' } satisfies OAuthErrorBody);
        }
        expect((await call(new Request(`${ORIGIN}${OAUTH_DEVICE_CODE_PATH}`))).status).toBe(405);
        const form = new Request(`${ORIGIN}${OAUTH_DEVICE_CODE_PATH}`, {
            method: 'POST',
            body: new URLSearchParams({ clientId: ORG_CLIENT_ID }),
        });
        expect((await call(form)).status).toBe(415);
        expect(github).not.toHaveBeenCalled();
    });

    test('answers unknown_app for an app GitHub does not know or that has the Device Flow off', async () => {
        const answers: [string, ResponseInit?][] = [
            ['{"error":"Not Found"}', { status: 404 }],
            [JSON.stringify({ error: 'device_flow_disabled', error_description: 'Device Flow must be enabled' })],
            [JSON.stringify({ error: 'incorrect_client_credentials' })],
        ];

        for (const [body, init] of answers) {
            githubAnswers(body, init);
            const response = await call(deviceCodeRequest({ clientId: ORG_CLIENT_ID }));

            expect({ body, status: response.status }).toEqual({ body, status: 400 });
            expect(await response.json()).toEqual({ error: 'unknown_app' } satisfies OAuthErrorBody);
        }
    });

    test('answers 502 when GitHub is unreachable or its answer is unusable, never a code to a foreign page', async () => {
        const usable = {
            device_code: DEVICE_CODE,
            user_code: USER_CODE,
            verification_uri: 'https://github.com/login/device',
            expires_in: 899,
            interval: 5,
        };
        const failures: (() => void)[] = [
            () => github.mockRejectedValue(new TypeError('fetch failed')),
            () => githubAnswers('<html>Unicorn!</html>', { status: 503, headers: { 'content-type': 'text/html' } }),
            () => githubAnswers('not json'),
            () => githubAnswers(JSON.stringify({ ...usable, verification_uri: 'https://evil.test/login/device' })),
            () => githubAnswers(JSON.stringify({ ...usable, device_code: 'a b' })),
            () => githubAnswers(JSON.stringify({ ...usable, interval: undefined })),
        ];

        for (const [index, fail] of failures.entries()) {
            fail();
            const response = await call(deviceCodeRequest({ clientId: ORG_CLIENT_ID }));

            expect({ index, status: response.status }).toEqual({ index, status: 502 });
            expect(await response.json()).not.toHaveProperty('userCode');
        }
    });
});

describe('POST /api/auth/device/token', () => {
    test('trades an approved device code for the token and the scopes GitHub granted, with no secret', async () => {
        githubAnswers(
            JSON.stringify({ access_token: DEVICE_TOKEN, token_type: 'bearer', scope: 'project,read:org,repo' }),
        );

        const response = await call(deviceTokenRequest({ clientId: ORG_CLIENT_ID, deviceCode: DEVICE_CODE }));

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toEqual({
            accessToken: DEVICE_TOKEN,
            refreshToken: null,
            expiresIn: null,
            scopes: ['project', 'read:org', 'repo'],
        } satisfies OAuthTokenExchangeResult);
        expect(sentToGitHub()).toEqual({
            url: 'https://github.com/login/oauth/access_token',
            accept: 'application/json',
            form: {
                client_id: ORG_CLIENT_ID,
                device_code: DEVICE_CODE,
                grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
            },
        });
    });

    test('answers pending while the user has not approved, and slowDown with GitHub’s new interval', async () => {
        githubAnswers(JSON.stringify({ error: 'authorization_pending', error_description: 'pending' }));
        const pending = await call(deviceTokenRequest({ clientId: ORG_CLIENT_ID, deviceCode: DEVICE_CODE }));
        githubAnswers(JSON.stringify({ error: 'slow_down', error_description: 'Too many requests', interval: 10 }));
        const slowDown = await call(deviceTokenRequest({ clientId: ORG_CLIENT_ID, deviceCode: DEVICE_CODE }));

        expect(pending.status).toBe(200);
        expect(await pending.json()).toEqual({ status: 'pending' } satisfies OAuthDevicePending);
        expect(slowDown.status).toBe(200);
        expect(await slowDown.json()).toEqual({ status: 'slowDown', interval: 10 } satisfies OAuthDevicePending);
    });

    test('passes GitHub’s expiry and denial on as failures', async () => {
        const cases: [string, ResponseInit | undefined, string][] = [
            [JSON.stringify({ error: 'expired_token' }), undefined, 'expired_token'],
            [JSON.stringify({ error: 'access_denied' }), undefined, 'access_denied'],
        ];

        for (const [body, init, error] of cases) {
            githubAnswers(body, init);
            const response = await call(deviceTokenRequest({ clientId: ORG_CLIENT_ID, deviceCode: DEVICE_CODE }));

            expect({ body, status: response.status }).toEqual({ body, status: 400 });
            expect(await response.json()).toMatchObject({ error } satisfies OAuthErrorBody);
        }
    });

    test('forwards nothing but an OAuth App’s client ID and a device code of sane shape', async () => {
        for (const body of [
            { deviceCode: DEVICE_CODE },
            { clientId: 'Iv1.0123456789abcdef', deviceCode: DEVICE_CODE },
            { clientId: ORG_CLIENT_ID },
            { clientId: ORG_CLIENT_ID, deviceCode: 'short' },
            { clientId: ORG_CLIENT_ID, deviceCode: 'a'.repeat(129) },
            { clientId: ORG_CLIENT_ID, deviceCode: `${DEVICE_CODE}&client_secret=x` },
        ]) {
            const response = await call(deviceTokenRequest(body));

            expect({ body, status: response.status }).toEqual({ body, status: 400 });
            expect(await response.json()).toMatchObject({ error: 'invalid_request' } satisfies OAuthErrorBody);
        }
        expect(github).not.toHaveBeenCalled();
    });

    test('counts a created token, but no pending, refused or opted-out poll', async () => {
        const usage = usageBinding();
        const env = { ...ENV, USAGE: usage.binding };
        const poll = { clientId: ORG_CLIENT_ID, deviceCode: DEVICE_CODE };

        githubAnswers(JSON.stringify({ error: 'authorization_pending' }));
        await call(deviceTokenRequest(poll), env);
        githubAnswers(JSON.stringify({ error: 'slow_down', interval: 10 }));
        await call(deviceTokenRequest(poll), env);
        githubAnswers(JSON.stringify({ error: 'access_denied' }));
        await call(deviceTokenRequest(poll), env);
        githubAnswers(JSON.stringify({ access_token: DEVICE_TOKEN, scope: 'repo' }));
        await call(deviceTokenRequest({ ...poll, telemetry: false }), env);
        githubAnswers(JSON.stringify({ access_token: DEVICE_TOKEN, scope: 'repo' }));
        await call(deviceTokenRequest(poll), env);

        const expected: AnalyticsEngineDataPoint[] = [
            { blobs: ['token_created', 'web', ''], doubles: [1], indexes: ['token_created'] },
        ];
        expect(usage.points).toEqual(expected);
    });
});

function deviceCodeRequest(body: unknown) {
    return new Request(`${ORIGIN}${OAUTH_DEVICE_CODE_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    });
}

function deviceTokenRequest(body: unknown) {
    return new Request(`${ORIGIN}${OAUTH_DEVICE_TOKEN_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    });
}

/** The one request the Worker sent GitHub: where, what it accepts and its whole form, so no extra field slips in. */
function sentToGitHub() {
    expect(github).toHaveBeenCalledTimes(1);
    const [url, init] = github.mock.calls[0] ?? [];
    const body = init?.body;
    return {
        url,
        accept: new Headers(init?.headers).get('accept'),
        form: Object.fromEntries(body instanceof URLSearchParams ? body : []),
    };
}

test('the token exchange and the Device Flow answer no CORS, unlike the revocation', async () => {
    for (const path of [OAUTH_TOKEN_PATH, OAUTH_DEVICE_CODE_PATH, OAUTH_DEVICE_TOKEN_PATH]) {
        const response = await call(
            new Request(`${ORIGIN}${path}`, {
                method: 'OPTIONS',
                headers: { origin: 'https://evil.test', 'access-control-request-method': 'POST' },
            }),
        );

        expect({ path, cors: response.headers.get('access-control-allow-origin') }).toEqual({ path, cors: null });
    }
});

test('the desktop exchange, the refresh and the revocation answer the desktop app’s CORS preflight', async () => {
    for (const path of [OAUTH_DESKTOP_TOKEN_PATH, OAUTH_REFRESH_PATH, OAUTH_REVOKE_PATH]) {
        const response = await call(
            new Request(`${ORIGIN}${path}`, {
                method: 'OPTIONS',
                headers: {
                    origin: 'tauri://localhost',
                    'access-control-request-method': 'POST',
                    'access-control-request-headers': 'content-type',
                },
            }),
        );

        expect({ path, status: response.status }).toEqual({ path, status: 204 });
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        expect(response.headers.get('access-control-allow-methods')).toContain('POST');
        expect(response.headers.get('access-control-allow-headers')).toContain('content-type');
    }
    expect(github).not.toHaveBeenCalled();
});

test('without the OAuth App’s credentials the auth endpoints answer 500 not_configured', async () => {
    for (const env of [
        { ASSETS: ENV.ASSETS },
        { ASSETS: ENV.ASSETS, GITHQ_ENV: 'e2e' },
        { ASSETS: ENV.ASSETS, GITHQ_ENV: 'e2e', GITHUB_CLIENT_SECRET: '' },
        { ASSETS: ENV.ASSETS, GITHUB_CLIENT_SECRET: 'x', GITHQ_ENV: 'unknown' },
    ]) {
        for (const request of [
            new Request(`${ORIGIN}${OAUTH_AUTHORIZE_PATH}?state=${STATE}`),
            tokenRequest({ code: CODE, redirectUri: CALLBACK }),
            desktopTokenRequest({ code: CODE, redirectUri: DESKTOP_CALLBACK, codeVerifier: CODE_VERIFIER }),
            refreshRequest({ refreshToken: REFRESH_TOKEN }),
            revokeRequest({ token: TOKEN }),
        ]) {
            const response = await call(request, env);

            expect(response.status).toBe(500);
            expect(await response.json()).toMatchObject({ error: 'not_configured' } satisfies OAuthErrorBody);
        }
    }
    expect(github).not.toHaveBeenCalled();
});

test('resolves the client secret from the bindings through the Worker’s container, text bindings only', async () => {
    const container = await getWorkerContainer(ENV);

    expect(container.resolve(GITHUB_CLIENT_SECRET)).toBe(CLIENT_SECRET);
    expect(Object.keys(container.resolve(RuntimeConfig)).toSorted()).toEqual(['GITHQ_ENV', 'GITHUB_CLIENT_SECRET']);
    expect(await getWorkerContainer(ENV)).toBe(container);
});

test('answers an unknown API path with a JSON 404', async () => {
    const response = await call(new Request(`${ORIGIN}/api/nope`));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'not_found' } satisfies OAuthErrorBody);
});

describe('usage statistics', () => {
    // Headers a data point must never carry: the visitor's IP, browser and country.
    const VISITOR_HEADERS = {
        'cf-connecting-ip': '203.0.113.7',
        'user-agent': 'Mozilla/5.0 (Macintosh) Safari/605',
        'cf-ipcountry': 'PL',
    };

    test('counts a created token from the web app, with nothing but the event and the client', async () => {
        const usage = usageBinding();
        githubAnswers(JSON.stringify({ access_token: TOKEN, scope: 'repo' }));

        await call(
            tokenRequest(
                { code: CODE, redirectUri: CALLBACK },
                { headers: { 'content-type': 'application/json', ...VISITOR_HEADERS } },
            ),
            { ...ENV, USAGE: usage.binding },
        );

        const expected: AnalyticsEngineDataPoint[] = [
            { blobs: ['token_created', 'web', ''], doubles: [1], indexes: ['token_created'] },
        ];
        expect(usage.points).toEqual(expected);
    });

    test('counts a token created by the desktop app’s browser sign-in as the desktop’s', async () => {
        const usage = usageBinding();
        githubAnswers(JSON.stringify({ access_token: TOKEN, scope: 'repo' }));

        await call(
            desktopTokenRequest(
                { code: CODE, redirectUri: DESKTOP_CALLBACK, codeVerifier: CODE_VERIFIER },
                { headers: { 'content-type': 'application/json', origin: 'tauri://localhost', ...VISITOR_HEADERS } },
            ),
            { ...ENV, USAGE: usage.binding },
        );

        const expected: AnalyticsEngineDataPoint[] = [
            { blobs: ['token_created', 'desktop', ''], doubles: [1], indexes: ['token_created'] },
        ];
        expect(usage.points).toEqual(expected);
    });

    test('counts a token created by the phone app as the phone’s', async () => {
        const usage = usageBinding();
        githubAnswers(JSON.stringify({ access_token: TOKEN, scope: 'repo' }));

        await call(
            desktopTokenRequest(
                {
                    code: CODE,
                    redirectUri: PHONE_CALLBACK,
                    codeVerifier: CODE_VERIFIER,
                    [USAGE_CLIENT_FIELD]: MOBILE_USAGE_CLIENT,
                },
                { headers: { 'content-type': 'application/json', origin: 'tauri://localhost', ...VISITOR_HEADERS } },
            ),
            { ...ENV, USAGE: usage.binding },
        );

        const expected: AnalyticsEngineDataPoint[] = [
            { blobs: ['token_created', 'mobile', ''], doubles: [1], indexes: ['token_created'] },
        ];
        expect(usage.points).toEqual(expected);
    });

    test('counts a revoked token from the desktop app, but not one GitHub no longer knew', async () => {
        const usage = usageBinding();
        github.mockResolvedValueOnce(new Response(null, { status: 204 }));
        github.mockResolvedValueOnce(new Response('{"message":"Not Found"}', { status: 404 }));

        for (let i = 0; i < 2; i++) {
            await call(
                revokeRequest(
                    { token: TOKEN },
                    {
                        headers: {
                            'content-type': 'application/json',
                            origin: 'tauri://localhost',
                            ...VISITOR_HEADERS,
                        },
                    },
                ),
                { ...ENV, USAGE: usage.binding },
            );
        }

        const point: AnalyticsEngineDataPoint = {
            blobs: ['token_revoked', 'desktop', ''],
            doubles: [1],
            indexes: ['token_revoked'],
        };
        expect(usage.points).toEqual([point]);
    });

    test('counts a refreshed token, from the web app and from the desktop app', async () => {
        const usage = usageBinding();
        const env = { ...ENV, USAGE: usage.binding };
        const renewed = JSON.stringify({ access_token: NEW_TOKEN, refresh_token: NEW_REFRESH_TOKEN, scope: 'repo' });

        githubAnswers(renewed);
        await call(
            refreshRequest(
                { refreshToken: REFRESH_TOKEN },
                { headers: { 'content-type': 'application/json', ...VISITOR_HEADERS } },
            ),
            env,
        );
        githubAnswers(renewed);
        await call(
            refreshRequest(
                { refreshToken: REFRESH_TOKEN },
                { headers: { 'content-type': 'application/json', origin: 'tauri://localhost', ...VISITOR_HEADERS } },
            ),
            env,
        );

        const expected: AnalyticsEngineDataPoint[] = [
            { blobs: ['token_refreshed', 'web', ''], doubles: [1], indexes: ['token_refreshed'] },
            { blobs: ['token_refreshed', 'desktop', ''], doubles: [1], indexes: ['token_refreshed'] },
        ];
        expect(usage.points).toEqual(expected);
    });

    test('counts nothing when the body turns statistics off', async () => {
        const usage = usageBinding();
        githubAnswers(JSON.stringify({ access_token: TOKEN, scope: 'repo' }));
        const env = { ...ENV, USAGE: usage.binding };

        const exchanged = await call(tokenRequest({ code: CODE, redirectUri: CALLBACK, telemetry: false }), env);
        githubAnswers(JSON.stringify({ access_token: TOKEN, scope: 'repo' }));
        const desktopExchanged = await call(
            desktopTokenRequest({
                code: CODE,
                redirectUri: DESKTOP_CALLBACK,
                codeVerifier: CODE_VERIFIER,
                telemetry: false,
            }),
            env,
        );
        github.mockResolvedValue(new Response(null, { status: 204 }));
        const revoked = await call(revokeRequest({ token: TOKEN, telemetry: false }), env);
        githubAnswers(JSON.stringify({ access_token: NEW_TOKEN, refresh_token: NEW_REFRESH_TOKEN, scope: 'repo' }));
        const refreshed = await call(refreshRequest({ refreshToken: REFRESH_TOKEN, telemetry: false }), env);

        expect([exchanged.status, desktopExchanged.status, revoked.status, refreshed.status]).toEqual([
            200, 200, 204, 200,
        ]);
        expect(usage.points).toEqual([]);
    });

    test('counts no refused or failed exchange, revocation or refresh', async () => {
        const usage = usageBinding();
        const env = { ...ENV, USAGE: usage.binding };

        githubAnswers(JSON.stringify({ error: 'bad_verification_code' }));
        await call(tokenRequest({ code: CODE, redirectUri: CALLBACK }), env);
        github.mockRejectedValueOnce(new TypeError('fetch failed'));
        await call(tokenRequest({ code: CODE, redirectUri: CALLBACK }), env);
        await call(tokenRequest({ code: CODE, redirectUri: 'https://evil.test/auth/callback' }), env);
        const desktopExchange = { code: CODE, redirectUri: DESKTOP_CALLBACK, codeVerifier: CODE_VERIFIER };
        githubAnswers(JSON.stringify({ error: 'bad_verification_code' }));
        await call(desktopTokenRequest(desktopExchange), env);
        github.mockRejectedValueOnce(new TypeError('fetch failed'));
        await call(desktopTokenRequest(desktopExchange), env);
        await call(desktopTokenRequest({ ...desktopExchange, codeVerifier: 'short' }), env);
        await call(new Request(`${ORIGIN}${OAUTH_DESKTOP_TOKEN_PATH}`, { method: 'OPTIONS' }), env);
        github.mockResolvedValueOnce(new Response('{"message":"Validation Failed"}', { status: 422 }));
        await call(revokeRequest({ token: TOKEN }), env);
        github.mockRejectedValueOnce(new TypeError('network down'));
        await call(revokeRequest({ token: TOKEN }), env);
        await call(revokeRequest({ token: 'ghp_APersonalAccessToken0123' }), env);
        await call(new Request(`${ORIGIN}${OAUTH_REVOKE_PATH}`, { method: 'OPTIONS' }), env);
        await call(revokeRequest({ token: TOKEN }), { ASSETS: ENV.ASSETS, USAGE: usage.binding });
        githubAnswers(JSON.stringify({ error: 'bad_refresh_token' }));
        await call(refreshRequest({ refreshToken: REFRESH_TOKEN }), env);
        github.mockRejectedValueOnce(new TypeError('fetch failed'));
        await call(refreshRequest({ refreshToken: REFRESH_TOKEN }), env);
        await call(refreshRequest({ refreshToken: TOKEN }), env);

        expect(usage.points).toEqual([]);
    });

    test('answers the same with the binding, without it and when it throws', async () => {
        const throwing: WorkerEnv['USAGE'] = {
            writeDataPoint() {
                throw new Error('Analytics Engine is down');
            },
        };
        const envs: WorkerEnv[] = [ENV, { ...ENV, USAGE: usageBinding().binding }, { ...ENV, USAGE: throwing }];

        const answers: string[][] = [];
        for (const env of envs) {
            githubAnswers(JSON.stringify({ access_token: TOKEN, scope: 'repo' }));
            const exchanged = await call(tokenRequest({ code: CODE, redirectUri: CALLBACK }), env);
            github.mockResolvedValue(new Response(null, { status: 204 }));
            const revoked = await call(revokeRequest({ token: TOKEN }), env);
            answers.push([await describeResponse(exchanged), await describeResponse(revoked)]);
        }

        expect(answers[0]?.[0]).toContain(TOKEN);
        expect(answers[1]).toEqual(answers[0]);
        expect(answers[2]).toEqual(answers[0]);
    });
});

describe('the landing page and the app at /', () => {
    // The assets answer by path, as the real ones do: `/` is the shell, `/_landing` the landing.
    const env: WorkerEnv = {
        ...ENV,
        ASSETS: {
            fetch: request =>
                Promise.resolve(new Response(new URL(request.url).pathname === '/' ? 'shell' : 'landing')),
        },
    };

    test('routes / by the signed-in cookie', async () => {
        expect(await (await call(new Request(`${ORIGIN}/?utm_source=x`), env)).text()).toBe('landing');
        const signedIn = new Request(`${ORIGIN}/`, { headers: { cookie: 'githq_signed_in=1' } });
        expect(await (await call(signedIn, env)).text()).toBe('shell');
    });

    test('never answers the landing at /_landing', async () => {
        expect(await (await call(new Request(`${ORIGIN}/_landing`), env)).text()).toBe('shell');
    });
});

/** A fake Analytics Engine binding that keeps every data point written to it. */
function usageBinding() {
    const points: AnalyticsEngineDataPoint[] = [];
    const binding: WorkerEnv['USAGE'] = {
        writeDataPoint(point) {
            points.push(point);
        },
    };
    return { points, binding };
}

/** A response's status, headers and body as one string, to compare answers whole. */
async function describeResponse(response: Response) {
    const headers = [...response.headers].map(([name, value]) => `${name}: ${value}`).join('\n');
    return `${response.status}\n${headers}\n${await response.clone().text()}`;
}
