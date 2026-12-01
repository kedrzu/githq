import { OAUTH_DEVICE_CODE_PATH, OAUTH_DEVICE_TOKEN_PATH } from '@githq/github/oauth.js';
import type { OAuthDeviceCode } from '@githq/github/oauth.js';
import { parseJson } from '@githq/github/utils/parseJson.js';
import { defineInterface } from '@nzyme/ioc/Interface.js';
import { Logger } from '@nzyme/logging/Logger.js';
import { assert } from '@nzyme/utils/assert.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';

import { Browser } from '@/services/Browser.js';
import type { BrowserShape } from '@/services/Browser.js';
import { Clock } from '@/services/Clock.js';
import type { ClockShape } from '@/services/Clock.js';

import { readOAuthTokenAnswer } from './utils/readOAuthTokenAnswer.js';
import { withUsageStatisticsChoice } from './utils/withUsageStatisticsChoice.js';

/** The code GitHub gave for a device sign-in: what to show and where the user types it. */
export interface DeviceCode {
    /** The code the user types on GitHub (`WDJB-MJHT`). */
    readonly userCode: string;
    /** The page they type it on (`https://github.com/login/device`). */
    readonly verificationUri: string;
    /** How many seconds the code is valid for, as GitHub said. */
    readonly expiresIn: number;
}

/** What GitHub issued once the user approved the sign-in. */
export interface DeviceGrant {
    readonly token: string;
    /** The scopes GitHub granted, comma-separated as GitHub sends them (`repo,project,read:org`). */
    readonly scope: string;
    /** The token that gets a new `token` once it expires; `null` when GitHub issued a token that never expires. */
    readonly refreshToken: string | null;
    /** How many seconds `token` is valid for, as GitHub said; `null` when it never expires. */
    readonly expiresIn: number | null;
}

/**
 * Why the device flow ended without a token: `expired` — the code ran out before the user approved it; `denied` —
 * the user declined on GitHub; `offline` — GitHub (or the Worker in front of it) could not be reached; `unknownApp` —
 * GitHub knows no OAuth App with the client ID, or its device flow is off; `failed` — anything else.
 */
export type DeviceFlowFailure = 'expired' | 'denied' | 'offline' | 'unknownApp' | 'failed';

/** A step of the device flow: what it answered, or why it did not. */
export type DeviceFlowResult<T> =
    | { readonly ok: true; readonly value: T }
    | { readonly ok: false; readonly failure: DeviceFlowFailure };

/** GitHub's device flow, one attempt at a time: a code for the user to approve, then the wait for their approval. */
export interface DeviceFlowShape {
    /**
     * Asks GitHub for a code to sign in through the OAuth App `clientId` — an organization's own — or githq's own with
     * `null` (the desktop app only), superseding any attempt started before.
     */
    requestCode(clientId: string | null): Promise<DeviceFlowResult<DeviceCode>>;
    /**
     * Waits until the user approved the code {@link requestCode} gave last, declined it, or it expired. Once `signal`
     * aborts, what it answers is not to be heard.
     */
    awaitGrant(signal: AbortSignal): Promise<DeviceFlowResult<DeviceGrant>>;
}

/**
 * The device flow: the web's — through the Worker, which relays the requests GitHub answers no CORS for, polled from
 * here — unless the app sets another (the desktop app's native one, `desktop/NativeDeviceFlow.ts`).
 */
export const DeviceFlow = defineInterface<DeviceFlowShape>({
    name: 'DeviceFlow',
    default: container =>
        createWorkerDeviceFlow({
            browser: container.resolve(Browser),
            clock: container.resolve(Clock),
            logger: container.resolve(Logger),
        }),
});

/** The parameters of {@link createWorkerDeviceFlow}. */
interface CreateWorkerDeviceFlowParams {
    readonly browser: BrowserShape;
    readonly clock: ClockShape;
    readonly logger: Logger;
}

/** The code {@link DeviceFlowShape.requestCode} got last, for {@link DeviceFlowShape.awaitGrant} to poll with. */
interface StartedFlow {
    readonly clientId: string;
    readonly deviceCode: string;
    /** The least time between polls, as GitHub said (ms). */
    readonly intervalMs: number;
    /** When the code expires (epoch ms). */
    readonly expiresAt: number;
}

/** How much longer to wait between polls after each `slowDown` (RFC 8628), unless GitHub asks for longer. */
const SLOW_DOWN_STEP_MS = 5000;

/**
 * The web's device flow, for an organization's own OAuth App only (githq's own signs in on the web with the redirect
 * flow): the Worker's {@link OAUTH_DEVICE_CODE_PATH}, then {@link OAUTH_DEVICE_TOKEN_PATH} polled no faster than
 * GitHub's interval, slower after each `slowDown`, until a token, a failure, the code's expiry or the abort. The
 * device code stays here; it is never logged.
 */
function createWorkerDeviceFlow({ browser, clock, logger }: CreateWorkerDeviceFlowParams): DeviceFlowShape {
    let started: StartedFlow | null = null;
    // Counts the requests, so an answer to one superseded by a newer one is not installed.
    let requests = 0;

    return { requestCode, awaitGrant };

    async function requestCode(clientId: string | null): Promise<DeviceFlowResult<DeviceCode>> {
        assert(clientId !== null, "githq's own app signs in on the web with the redirect flow, not a device code");
        const request = ++requests;
        started = null;

        const answer = await post(OAUTH_DEVICE_CODE_PATH, { clientId });
        if (!answer.ok) {
            return answer;
        }

        const code = readDeviceCode(answer.value);
        if (!code) {
            logger.warn('The device sign-in got no usable code');
            return { ok: false, failure: 'failed' };
        }

        if (request === requests) {
            started = {
                clientId,
                deviceCode: code.deviceCode,
                intervalMs: code.interval * 1000,
                expiresAt: clock.now() + code.expiresIn * 1000,
            };
        }

        return {
            ok: true,
            value: { userCode: code.userCode, verificationUri: code.verificationUri, expiresIn: code.expiresIn },
        };
    }

    async function awaitGrant(signal: AbortSignal): Promise<DeviceFlowResult<DeviceGrant>> {
        // One wait per code.
        const flow = started;
        started = null;
        if (!flow) {
            return { ok: false, failure: 'failed' };
        }

        let intervalMs = flow.intervalMs;
        for (;;) {
            await wait(intervalMs, signal);
            if (signal.aborted) {
                return { ok: false, failure: 'failed' };
            }

            // GitHub would answer `expired_token` by now; no need to ask.
            if (clock.now() >= flow.expiresAt) {
                return { ok: false, failure: 'expired' };
            }

            const answer = await post(
                OAUTH_DEVICE_TOKEN_PATH,
                withUsageStatisticsChoice(browser.localStorage, {
                    clientId: flow.clientId,
                    deviceCode: flow.deviceCode,
                }),
            );
            if (!answer.ok || signal.aborted) {
                return answer.ok ? { ok: false, failure: 'failed' } : answer;
            }

            const grant = readOAuthTokenAnswer(answer.value);
            if (grant) {
                return {
                    ok: true,
                    value: {
                        token: grant.accessToken,
                        scope: grant.scopes.join(','),
                        refreshToken: grant.refreshToken,
                        expiresIn: grant.expiresIn,
                    },
                };
            }

            const next = answer.value;
            if (isPlainObject(next) && next.status === 'pending') {
                continue;
            }

            if (isPlainObject(next) && next.status === 'slowDown') {
                const sentMs = typeof next.interval === 'number' ? next.interval * 1000 : 0;
                intervalMs = Math.max(sentMs, intervalMs + SLOW_DOWN_STEP_MS);
                continue;
            }

            logger.warn('The device sign-in got an answer it cannot read');
            return { ok: false, failure: 'failed' };
        }
    }

    /** Posts `body` to the Worker's endpoint at `path`: its JSON answer on success, the failure it names otherwise. */
    async function post(path: string, body: Record<string, string | boolean>): Promise<DeviceFlowResult<unknown>> {
        let response: Response;
        let text: string;
        try {
            response = await browser.fetch(path, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            // Read here too: a connection dropped while the answer arrives rejects the read.
            text = await response.text();
        } catch (error) {
            logger.warn('The device sign-in could not reach the Worker', { error });
            return { ok: false, failure: 'offline' };
        }

        const answer: unknown = parseJson(text);
        if (response.ok) {
            return { ok: true, value: answer };
        }

        const error = isPlainObject(answer) && typeof answer.error === 'string' ? answer.error : null;
        switch (error) {
            case 'expired_token':
                return { ok: false, failure: 'expired' };
            case 'access_denied':
                return { ok: false, failure: 'denied' };
            case 'unknown_app':
                return { ok: false, failure: 'unknownApp' };
            case 'github_unreachable':
                return { ok: false, failure: 'offline' };
            default:
                logger.warn('The device sign-in failed', { status: response.status, error });
                return { ok: false, failure: 'failed' };
        }
    }

    /** Resolves after `ms`, or at once when `signal` aborts. */
    function wait(ms: number, signal: AbortSignal): Promise<void> {
        return new Promise(resolve => {
            if (signal.aborted) {
                resolve();
                return;
            }

            const cancel = clock.schedule(done, ms);
            signal.addEventListener('abort', done, { once: true });

            function done() {
                cancel();
                signal.removeEventListener('abort', done);
                resolve();
            }
        });
    }
}

/** The Worker's answer starting the device flow, or `null` when a field is missing or not what githq can use. */
function readDeviceCode(body: unknown): OAuthDeviceCode | null {
    if (
        !isPlainObject(body) ||
        typeof body.deviceCode !== 'string' ||
        body.deviceCode === '' ||
        typeof body.userCode !== 'string' ||
        body.userCode === '' ||
        typeof body.verificationUri !== 'string' ||
        !body.verificationUri.startsWith('https://github.com/') ||
        typeof body.expiresIn !== 'number' ||
        body.expiresIn <= 0 ||
        typeof body.interval !== 'number' ||
        body.interval <= 0
    ) {
        return null;
    }

    return {
        deviceCode: body.deviceCode,
        userCode: body.userCode,
        verificationUri: body.verificationUri,
        expiresIn: body.expiresIn,
        interval: body.interval,
    };
}
