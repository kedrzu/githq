import { isOAuthAppClientId, OAUTH_SCOPES } from '@githq/github/oauth.js';
import type { OAuthDeviceCode, OAuthDevicePending, OAuthErrorBody } from '@githq/github/oauth.js';
import { parseJson } from '@githq/github/utils/parseJson.js';

import { authError, methodNotAllowed, readJsonObject, readTokenGrant } from './githubOAuth.js';
import { getUsageClient, isUsageOptedOut, recordUsage } from './usage.js';
import type { WorkerEnv } from './WorkerEnv.js';

/**
 * GitHub's Device Flow for an organisation's own OAuth App, which the user names by its public client ID: the
 * browser cannot call GitHub's device endpoints itself (they answer no CORS), so the Worker relays the two requests.
 *
 * 1. The app calls `POST /api/auth/device/code` with `{ clientId }` ({@link requestDeviceCode}) and shows the user
 *    code; the user types it on GitHub.
 * 2. The app polls `POST /api/auth/device/token` with `{ clientId, deviceCode }` ({@link pollDeviceToken}) until it
 *    answers a token or a failure.
 *
 * No client secret takes part (the Device Flow needs none, and githq has none for someone else's app), so these
 * endpoints work whether or not the Worker has its own OAuth App configured. Nothing is stored, and nothing is
 * answered CORS: only the web app calls them (the desktop app talks to GitHub from Rust). Only a client ID shaped
 * like an OAuth App's and a device code of sane shape are forwarded, only to github.com, always with githq's scopes.
 * Logs carry only statuses and GitHub's error codes, never the device code, the user code or a token.
 */

const GITHUB_DEVICE_CODE_URL = 'https://github.com/login/device/code';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';

/** Where GitHub's answer may send the user to type the code: GitHub itself, nowhere else. */
const GITHUB_VERIFICATION_PREFIX = 'https://github.com/';

/**
 * A device code: GitHub's are 40 hex characters today; the pattern allows for a change of format but keeps arbitrary
 * input from being forwarded.
 */
const DEVICE_CODE_PATTERN = /^[\w-]{16,128}$/;

/**
 * `POST /api/auth/device/code` with JSON `{ clientId }`: starts the Device Flow for that OAuth App at GitHub and
 * answers an {@link OAuthDeviceCode}.
 */
export async function requestDeviceCode(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
        return methodNotAllowed('POST');
    }

    const body = await readJsonObject(request);
    if (body instanceof Response) {
        return body;
    }

    const clientId = readClientId(body);
    if (!clientId) {
        return badRequest('clientId is missing or not an OAuth App’s client ID');
    }

    const answer = await askGitHub(GITHUB_DEVICE_CODE_URL, { client_id: clientId, scope: OAUTH_SCOPES.join(' ') });
    if (answer instanceof Response) {
        return answer;
    }

    const error = readGitHubError(answer);
    if (error) {
        return deviceFailure(error);
    }

    const deviceCode = readDeviceCode(answer);
    if (!deviceCode) {
        console.error('GitHub device code endpoint answered without a usable device code');
        return authError(502, { error: 'github_bad_response' });
    }

    return Response.json(deviceCode, { headers: { 'cache-control': 'no-store' } });
}

/**
 * `POST /api/auth/device/token` with JSON `{ clientId, deviceCode, telemetry? }`: asks GitHub once whether the user
 * approved. Answers an `OAuthTokenExchangeResult` when they have, an {@link OAuthDevicePending} while they have not,
 * and an {@link OAuthErrorBody} when the code expired, the user denied it or GitHub knows no such app. A token
 * created is counted unless the body turns statistics off; a poll still pending or failed is not.
 */
export async function pollDeviceToken(request: Request, env: WorkerEnv): Promise<Response> {
    if (request.method !== 'POST') {
        return methodNotAllowed('POST');
    }

    const body = await readJsonObject(request);
    if (body instanceof Response) {
        return body;
    }

    const clientId = readClientId(body);
    if (!clientId) {
        return badRequest('clientId is missing or not an OAuth App’s client ID');
    }

    const deviceCode = 'deviceCode' in body ? body.deviceCode : undefined;
    if (typeof deviceCode !== 'string' || !DEVICE_CODE_PATTERN.test(deviceCode)) {
        return badRequest('deviceCode is missing or malformed');
    }

    const answer = await askGitHub(GITHUB_TOKEN_URL, {
        client_id: clientId,
        device_code: deviceCode,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    });
    if (answer instanceof Response) {
        return answer;
    }

    const error = readGitHubError(answer);
    if (error) {
        switch (error.error) {
            case 'authorization_pending':
                return Response.json({ status: 'pending' } satisfies OAuthDevicePending, {
                    headers: { 'cache-control': 'no-store' },
                });
            case 'slow_down': {
                const interval = 'interval' in answer ? positiveNumber(answer.interval) : undefined;
                return Response.json({ status: 'slowDown', interval } satisfies OAuthDevicePending, {
                    headers: { 'cache-control': 'no-store' },
                });
            }
            default:
                return deviceFailure(error);
        }
    }

    const grant = readTokenGrant(answer);
    if (!grant) {
        console.error('GitHub token endpoint answered the device grant without an access token');
        return authError(502, { error: 'github_bad_response' });
    }

    if (!isUsageOptedOut(body)) {
        recordUsage(env, 'token_created', { client: getUsageClient(request, body), platform: '' });
    }
    return Response.json(grant, { headers: { 'cache-control': 'no-store' } });
}

/**
 * Posts the form to one of GitHub's device endpoints and reads its JSON answer, or the Worker's answer when there is
 * none to read. GitHub refuses most requests with HTTP 200 and `{ error }`, which the caller reads; an unknown client
 * ID it answers `404` (observed, undocumented), which is the user's unknown app.
 */
async function askGitHub(url: string, form: Record<string, string>): Promise<object | Response> {
    let response: Response;
    let text: string;
    try {
        response = await fetch(url, {
            method: 'POST',
            headers: { accept: 'application/json' },
            body: new URLSearchParams(form),
        });
        // Read here too: a connection dropped while the answer arrives rejects the read.
        text = await response.text();
    } catch {
        console.error('GitHub device flow endpoint unreachable');
        return authError(502, { error: 'github_unreachable' });
    }

    if (response.status === 404) {
        console.warn('GitHub device flow endpoint knows no such OAuth App');
        return authError(400, { error: 'unknown_app' });
    }

    const answer = response.ok ? parseJson(text) : undefined;
    if (typeof answer !== 'object' || answer === null) {
        console.error(`GitHub device flow endpoint answered ${response.status} without a JSON object`);
        return authError(502, {
            error: 'github_bad_response',
            description: `GitHub answered ${response.status} without a JSON object`,
        });
    }
    return answer;
}

/** GitHub's `{ error, error_description }`, when its answer is a refusal. */
function readGitHubError(answer: object): OAuthErrorBody | undefined {
    if (!('error' in answer) || typeof answer.error !== 'string') {
        return undefined;
    }
    const description =
        'error_description' in answer && typeof answer.error_description === 'string'
            ? answer.error_description
            : undefined;
    return { error: answer.error, description };
}

/**
 * The answer to GitHub's refusal. An app with the Device Flow off in its settings, or a client ID that names no app,
 * is `unknown_app`: the user typed the ID, so it is theirs to fix, not the Worker's configuration. Any other code,
 * among them `expired_token` and `access_denied`, is passed on as GitHub's.
 */
function deviceFailure(error: OAuthErrorBody): Response {
    console.warn(`GitHub refused the device flow request: ${error.error}`);
    switch (error.error) {
        case 'device_flow_disabled':
        case 'incorrect_client_credentials':
            return authError(400, { error: 'unknown_app' });
        default:
            return authError(400, error);
    }
}

function readClientId(body: object): string | undefined {
    const clientId = 'clientId' in body ? body.clientId : undefined;
    return typeof clientId === 'string' && isOAuthAppClientId(clientId) ? clientId : undefined;
}

/** GitHub's answer starting the Device Flow, or `undefined` when a field is missing or not what githq can use. */
function readDeviceCode(answer: object): OAuthDeviceCode | undefined {
    const deviceCode = 'device_code' in answer ? answer.device_code : undefined;
    const userCode = 'user_code' in answer ? answer.user_code : undefined;
    const verificationUri = 'verification_uri' in answer ? answer.verification_uri : undefined;
    const expiresIn = 'expires_in' in answer ? positiveNumber(answer.expires_in) : undefined;
    const interval = 'interval' in answer ? positiveNumber(answer.interval) : undefined;
    if (
        typeof deviceCode !== 'string' ||
        !DEVICE_CODE_PATTERN.test(deviceCode) ||
        typeof userCode !== 'string' ||
        userCode === '' ||
        typeof verificationUri !== 'string' ||
        !verificationUri.startsWith(GITHUB_VERIFICATION_PREFIX) ||
        expiresIn == null ||
        interval == null
    ) {
        return undefined;
    }
    return { deviceCode, userCode, verificationUri, expiresIn, interval };
}

function positiveNumber(value: unknown): number | undefined {
    return typeof value === 'number' && value > 0 ? value : undefined;
}

function badRequest(description: string): Response {
    return authError(400, { error: 'invalid_request', description });
}
