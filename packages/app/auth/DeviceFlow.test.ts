/// <reference types="bun" />
import { expect, test } from 'bun:test';

import { OAUTH_DEVICE_CODE_PATH, OAUTH_DEVICE_TOKEN_PATH } from '@githq/github/oauth.js';
import type { OAuthDeviceCode } from '@githq/github/oauth.js';
import { USAGE_STATISTICS_OFF_KEY, USAGE_STATISTICS_OFF_VALUE } from '@githq/github/usageStatistics.js';

import { createTestSession, TEST_START } from '@/testing/createTestSession.js';
import type { TestRestAnswer } from '@/testing/createTestSession.js';
import { settle } from '@/testing/settle.js';

import { DeviceFlow } from './DeviceFlow.js';
import type { DeviceFlowResult, DeviceGrant } from './DeviceFlow.js';

const CLIENT_ID = 'Ov23liAAAAAAAAAAAAAA';
const CODE: OAuthDeviceCode = {
    deviceCode: '3584d83530557fdd1f46af8289938c8ef79f9dc5',
    userCode: 'WDJB-MJHT',
    verificationUri: 'https://github.com/login/device',
    expiresIn: 900,
    interval: 5,
};
const CODE_ANSWER: TestRestAnswer = { status: 200, body: CODE };
const PENDING: TestRestAnswer = { status: 200, body: { status: 'pending' } };
const GRANTED: TestRestAnswer = {
    status: 200,
    body: { accessToken: 'gho_octocat', refreshToken: null, expiresIn: null, scopes: ['repo', 'project', 'read:org'] },
};

test("polls the Worker no faster than GitHub's interval, until GitHub issues the token", async () => {
    const { flow, polls, clock, requests } = setup([PENDING, PENDING, GRANTED]);

    const code = await flow.requestCode(CLIENT_ID);
    expect(code).toEqual({
        ok: true,
        value: { userCode: CODE.userCode, verificationUri: CODE.verificationUri, expiresIn: CODE.expiresIn },
    });
    expect(requests[0]).toEqual({ path: OAUTH_DEVICE_CODE_PATH, body: { clientId: CLIENT_ID }, at: TEST_START });

    const grant = watch(flow.awaitGrant(new AbortController().signal));
    await clock.advance(4999);
    expect(polls()).toEqual([]);
    await clock.advance(1);
    await clock.advance(10_000);

    expect(polls()).toEqual([TEST_START + 5000, TEST_START + 10_000, TEST_START + 15_000]);
    expect(requests[1]?.body).toEqual({ clientId: CLIENT_ID, deviceCode: CODE.deviceCode });
    const expected: DeviceFlowResult<DeviceGrant> = {
        ok: true,
        value: { token: 'gho_octocat', scope: 'repo,project,read:org', refreshToken: null, expiresIn: null },
    };
    expect(grant.result).toEqual(expected);
});

test('slows down when GitHub asks to: to the interval it sends, and at least 5 s longer each time', async () => {
    const slowDown: TestRestAnswer = { status: 200, body: { status: 'slowDown', interval: 20 } };
    const slowDownWithoutInterval: TestRestAnswer = { status: 200, body: { status: 'slowDown' } };
    const { flow, polls, clock } = setup([slowDown, PENDING, slowDownWithoutInterval, GRANTED]);

    await flow.requestCode(CLIENT_ID);
    const grant = watch(flow.awaitGrant(new AbortController().signal));
    await clock.advance(5000 + 20_000 + 20_000 + 25_000);

    expect(polls()).toEqual([TEST_START + 5000, TEST_START + 25_000, TEST_START + 45_000, TEST_START + 70_000]);
    expect(grant.result?.ok).toBe(true);
});

test('stops once the code expired, without asking GitHub again', async () => {
    const { flow, polls, clock } = setup(Array.from({ length: 200 }, () => PENDING));

    await flow.requestCode(CLIENT_ID);
    const grant = watch(flow.awaitGrant(new AbortController().signal));
    await clock.advance(CODE.expiresIn * 1000 + 10_000);

    expect(grant.result).toEqual({ ok: false, failure: 'expired' });
    expect(polls()).toHaveLength(CODE.expiresIn / CODE.interval - 1);
});

test('stops polling once aborted', async () => {
    const { flow, polls, clock } = setup(Array.from({ length: 10 }, () => PENDING));

    await flow.requestCode(CLIENT_ID);
    const abort = new AbortController();
    const grant = watch(flow.awaitGrant(abort.signal));
    await clock.advance(10_000);
    abort.abort();
    await settle();
    await clock.advance(60_000);

    expect(polls()).toHaveLength(2);
    expect(grant.result?.ok).toBe(false);
});

test("GitHub's refusals become the flow's failures", async () => {
    const cases = [
        { error: 'unknown_app', failure: 'unknownApp' },
        { error: 'expired_token', failure: 'expired' },
        { error: 'access_denied', failure: 'denied' },
        { error: 'github_unreachable', failure: 'offline' },
        { error: 'github_bad_response', failure: 'failed' },
    ] as const;
    for (const { error, failure } of cases) {
        const { flow, clock } = setup([{ status: 400, body: { error } }]);

        await flow.requestCode(CLIENT_ID);
        const grant = watch(flow.awaitGrant(new AbortController().signal));
        await clock.advance(5000);

        expect(grant.result).toEqual({ ok: false, failure });
    }
});

test('an app GitHub does not know fails the code, and a Worker out of reach is offline', async () => {
    const unknown = setup([], { status: 400, body: { error: 'unknown_app' } });
    expect(await unknown.flow.requestCode(CLIENT_ID)).toEqual({ ok: false, failure: 'unknownApp' });
    // No code: nothing to wait for.
    expect(await unknown.flow.awaitGrant(new AbortController().signal)).toEqual({ ok: false, failure: 'failed' });

    const unreachable = setup([], null);
    expect(await unreachable.flow.requestCode(CLIENT_ID)).toEqual({ ok: false, failure: 'offline' });
});

test('the polls tell the Worker not to count the token when usage statistics are off', async () => {
    const { flow, clock, requests, session } = setup([GRANTED]);
    session.localStorage.set(USAGE_STATISTICS_OFF_KEY, USAGE_STATISTICS_OFF_VALUE);

    await flow.requestCode(CLIENT_ID);
    void flow.awaitGrant(new AbortController().signal);
    await clock.advance(5000);

    expect(requests[1]?.body).toEqual({ clientId: CLIENT_ID, deviceCode: CODE.deviceCode, telemetry: false });
});

/** A request the Worker received, and when (epoch ms). */
interface WorkerRequest {
    readonly path: string;
    readonly body: unknown;
    readonly at: number;
}

/**
 * The web's device flow against a Worker answering the code with {@link CODE} — or `codeAnswer`, `null` for out of
 * reach — and its polls with `pollAnswers` in order.
 */
function setup(pollAnswers: readonly TestRestAnswer[], codeAnswer: TestRestAnswer | null = CODE_ANSWER) {
    const requests: WorkerRequest[] = [];
    const answers = [...pollAnswers];
    const session = createTestSession({
        login: null,
        answer: () => undefined,
        answerWorker: (path, body) => {
            requests.push({ path, body, at: session.clock.now() });
            return path === OAUTH_DEVICE_TOKEN_PATH ? answers.shift() : (codeAnswer ?? undefined);
        },
    });

    return {
        session,
        clock: session.clock,
        requests,
        flow: session.container.resolve(DeviceFlow),
        /** When each poll was sent. */
        polls: () => requests.filter(request => request.path === OAUTH_DEVICE_TOKEN_PATH).map(request => request.at),
    };
}

/** Follows `promise`: its result once it settles. */
function watch<T>(promise: Promise<T>) {
    const watched: { result: T | undefined } = { result: undefined };
    void (async () => {
        watched.result = await promise;
    })();
    return watched;
}
