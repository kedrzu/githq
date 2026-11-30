/// <reference types="bun" />
import { expect, test } from 'bun:test';

import type { OAuthCredentials } from '@githq/github/oauth.js';
import { createPromise } from '@nzyme/utils/createPromise.js';
import type { PromiseWrapper } from '@nzyme/utils/createPromise.js';
import { waitUntil } from '@nzyme/utils/waitUntil.js';

import { createTestSession, TEST_START } from '@/testing/createTestSession.js';

import { AuthStore } from './AuthStore.js';
import { DeviceFlow } from './DeviceFlow.js';
import type { DeviceCode, DeviceFlowFailure, DeviceFlowResult, DeviceFlowShape, DeviceGrant } from './DeviceFlow.js';
import type { DeviceSignInState } from './DeviceSignIn.js';
import { DeviceSignIn } from './DeviceSignIn.js';
import { OrganizationApps } from './OrganizationApps.js';
import { TokenVault } from './TokenVault.js';

const CODE: DeviceCode = { userCode: 'WDJB-MJHT', verificationUri: 'https://github.com/login/device', expiresIn: 900 };
const ALL_SCOPES = 'repo,project,read:org';
const CLIENT_ID = 'Ov23liAAAAAAAAAAAAAA';

test('a token with every scope githq asks for signs in and is kept, with what renews it', async () => {
    const { signIn, auth, vault, flow } = setup();

    await signIn.start(null);
    expect(signIn.state).toEqual({ kind: 'waiting', code: CODE });
    // `write:org` includes `read:org`.
    flow.grant(0, {
        token: 'gho_octocat',
        scope: 'repo, project, write:org',
        refreshToken: 'ghr_octocat',
        expiresIn: 28_800,
    });

    await waitUntil(() => auth.signedIn, { intervalMs: 1, timeoutMs: 1000 });
    expect(auth.viewer?.login).toBe('octocat');
    // The expiry counted from when GitHub issued the token.
    const expected: OAuthCredentials = {
        accessToken: 'gho_octocat',
        refreshToken: 'ghr_octocat',
        expiresAt: TEST_START + 28_800_000,
        clientId: null,
    };
    expect(vault.read()).toEqual(expected);
});

test('a token GitHub granted with fewer scopes than githq asks for is refused and never kept', async () => {
    const { signIn, auth, vault, flow, operations } = setup();

    await signIn.start(null);
    flow.grant(0, { token: 'gho_octocat', scope: 'repo,read:org', refreshToken: null, expiresIn: null });

    await waitUntil(() => signIn.state.kind !== 'waiting', { intervalMs: 1, timeoutMs: 1000 });
    const expected: DeviceSignInState = { kind: 'failed', failure: 'missingScopes' };
    expect(signIn.state).toEqual(expected);
    expect(auth.signedIn).toBe(false);
    expect(auth.token).toBeNull();
    expect(vault.read()).toBeNull();
    // Not even shown to GitHub.
    expect(operations()).toEqual([]);
});

test('every way an attempt fails ends in a failure that offers a new code, never in a wait', async () => {
    const failures: readonly DeviceFlowFailure[] = ['expired', 'denied', 'offline', 'unknownApp', 'failed'];
    for (const failure of failures) {
        const { signIn, flow } = setup();

        await signIn.start(null);
        flow.fail(0, failure);
        await waitUntil(() => signIn.state.kind === 'failed', { intervalMs: 1, timeoutMs: 1000 });
        expect(signIn.state).toEqual({ kind: 'failed', failure });

        // "Get a new code".
        await signIn.start(null);
        expect(signIn.state).toEqual({ kind: 'waiting', code: CODE });
    }

    // A flow that throws instead of answering does not leave a wait either.
    const { signIn, flow } = setup();
    await signIn.start(null);
    flow.waits[0]?.reject(new Error('IPC'));
    await waitUntil(() => signIn.state.kind === 'failed', { intervalMs: 1, timeoutMs: 1000 });
    expect(signIn.state).toEqual({ kind: 'failed', failure: 'failed' });
});

test('no code from GitHub, and no connection to ask it: the attempt fails at once', async () => {
    const { signIn, flow } = setup();
    flow.codeAnswer = Promise.resolve({ ok: false, failure: 'offline' });

    await signIn.start(null);

    expect(signIn.state).toEqual({ kind: 'failed', failure: 'offline' });
    expect(flow.waits).toEqual([]);
});

test('a token GitHub cannot be asked about fails the attempt', async () => {
    const { signIn, auth, vault, flow, session } = setup();
    session.github.holdIf = () => Promise.reject(new TypeError('Failed to fetch'));

    await signIn.start(null);
    flow.grant(0, { token: 'gho_octocat', scope: ALL_SCOPES, refreshToken: null, expiresIn: null });

    await waitUntil(() => signIn.state.kind === 'failed', { intervalMs: 1, timeoutMs: 1000 });
    expect(signIn.state).toEqual({ kind: 'failed', failure: 'failed' });
    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
});

test('a token arriving after the attempt was cancelled is dropped', async () => {
    const { signIn, auth, vault, flow, operations } = setup();

    await signIn.start(null);
    signIn.cancel();
    expect(signIn.state).toEqual({ kind: 'idle' });

    flow.grant(0, { token: 'gho_octocat', scope: ALL_SCOPES, refreshToken: null, expiresIn: null });
    await Bun.sleep(10);

    expect(signIn.state).toEqual({ kind: 'idle' });
    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
    expect(operations()).toEqual([]);
});

test('cancelled while GitHub is saying whose the token is: nothing is kept', async () => {
    const { signIn, auth, vault, flow, session, operations } = setup();
    const github = createPromise();
    session.github.hold = github.promise;

    await signIn.start(null);
    flow.grant(0, { token: 'gho_octocat', scope: ALL_SCOPES, refreshToken: null, expiresIn: null });
    await waitUntil(() => operations().length === 1, { intervalMs: 1, timeoutMs: 1000 });
    signIn.cancel();
    github.resolve();
    await Bun.sleep(10);

    expect(signIn.state).toEqual({ kind: 'idle' });
    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
});

test('a new code supersedes the attempt before it: what the old one answers is not heard', async () => {
    const { signIn, auth, flow } = setup();

    await signIn.start(null);
    await signIn.start(null);
    // The replaced attempt's wait ends; had it got a token, that is dropped too.
    flow.fail(0, 'failed');
    await Bun.sleep(10);

    expect(signIn.state).toEqual({ kind: 'waiting', code: CODE });

    flow.grant(1, { token: 'gho_octocat', scope: ALL_SCOPES, refreshToken: null, expiresIn: null });
    await waitUntil(() => auth.signedIn, { intervalMs: 1, timeoutMs: 1000 });
    expect(auth.token).toBe('gho_octocat');
});

test('cancelled while asking for a code: the code that comes is not shown', async () => {
    const { signIn, flow } = setup();
    const answer = createPromise<DeviceFlowResult<DeviceCode>>();
    flow.codeAnswer = answer.promise;

    const starting = signIn.start(null);
    expect(signIn.state).toEqual({ kind: 'requesting' });
    signIn.cancel();
    answer.resolve({ ok: true, value: CODE });
    await starting;

    expect(signIn.state).toEqual({ kind: 'idle' });
    expect(flow.waits).toEqual([]);
});

test("an organization's app: a token that never expires signs in, is kept with the app's client ID and the app is remembered", async () => {
    const { signIn, auth, vault, flow, apps } = setup();

    await signIn.start(CLIENT_ID, { organization: 'acme' });
    expect(flow.requested).toEqual([CLIENT_ID]);
    flow.grant(0, { token: 'gho_octocat', scope: ALL_SCOPES, refreshToken: null, expiresIn: null });

    await waitUntil(() => apps.apps.length > 0, { intervalMs: 1, timeoutMs: 1000 });
    expect(auth.signedIn).toBe(true);
    const expected: OAuthCredentials = {
        accessToken: 'gho_octocat',
        refreshToken: null,
        expiresAt: null,
        clientId: CLIENT_ID,
    };
    expect(vault.read()).toEqual(expected);
    expect(apps.apps).toEqual([{ clientId: CLIENT_ID, organization: 'acme', lastUsedAt: TEST_START }]);
});

test("an organization's app that issues expiring tokens is refused, and nothing is kept or remembered", async () => {
    const grants: readonly DeviceGrant[] = [
        { token: 'gho_octocat', scope: ALL_SCOPES, refreshToken: 'ghr_octocat', expiresIn: 28_800 },
        { token: 'gho_octocat', scope: ALL_SCOPES, refreshToken: null, expiresIn: 28_800 },
        { token: 'gho_octocat', scope: ALL_SCOPES, refreshToken: 'ghr_octocat', expiresIn: null },
    ];
    for (const grant of grants) {
        const { signIn, auth, vault, flow, apps, operations } = setup();

        await signIn.start(CLIENT_ID, { organization: null });
        flow.grant(0, grant);

        await waitUntil(() => signIn.state.kind !== 'waiting', { intervalMs: 1, timeoutMs: 1000 });
        const expected: DeviceSignInState = { kind: 'failed', failure: 'expiringToken' };
        expect(signIn.state).toEqual(expected);
        expect(auth.signedIn).toBe(false);
        expect(vault.read()).toBeNull();
        expect(apps.apps).toEqual([]);
        expect(operations()).toEqual([]);
    }
});

test("an organization's app granting fewer scopes than githq asks for is refused and not remembered", async () => {
    const { signIn, vault, flow, apps } = setup();

    await signIn.start(CLIENT_ID, { organization: 'acme' });
    flow.grant(0, { token: 'gho_octocat', scope: 'repo', refreshToken: null, expiresIn: null });

    await waitUntil(() => signIn.state.kind !== 'waiting', { intervalMs: 1, timeoutMs: 1000 });
    expect(signIn.state).toEqual({ kind: 'failed', failure: 'missingScopes' });
    expect(vault.read()).toBeNull();
    expect(apps.apps).toEqual([]);
});

/** The device sign-in over a signed-out session, with GitHub faked and the device flow answered by the test. */
function setup() {
    const session = createTestSession({ login: null, answer: () => undefined });
    const flow = createFakeFlow();
    session.container.set(DeviceFlow, flow.flow);

    return {
        session,
        flow,
        operations: session.operations,
        signIn: session.container.resolve(DeviceSignIn),
        auth: session.container.resolve(AuthStore),
        vault: session.container.resolve(TokenVault),
        apps: session.container.resolve(OrganizationApps),
    };
}

/** The device flow of {@link setup}: each wait for a grant waits for the test to answer it. */
interface FakeFlow {
    readonly flow: DeviceFlowShape;
    /** The client ID of each code asked for, in order. */
    readonly requested: (string | null)[];
    /** Each wait for a grant, in order, for the test to resolve or reject. */
    readonly waits: PromiseWrapper<DeviceFlowResult<DeviceGrant>>[];
    /** Answers the wait `index` with GitHub's grant. */
    grant(index: number, grant: DeviceGrant): void;
    /** Ends the wait `index` with `failure`. */
    fail(index: number, failure: DeviceFlowFailure): void;
    /** Asking for a code answers with this when set; with {@link CODE} at once otherwise. */
    codeAnswer: Promise<DeviceFlowResult<DeviceCode>> | null;
}

function createFakeFlow(): FakeFlow {
    const fake: FakeFlow = {
        flow: {
            requestCode: clientId => {
                fake.requested.push(clientId);
                return fake.codeAnswer ?? Promise.resolve({ ok: true, value: CODE });
            },
            awaitGrant: () => {
                const wait = createPromise<DeviceFlowResult<DeviceGrant>>();
                fake.waits.push(wait);
                return wait.promise;
            },
        },
        requested: [],
        waits: [],
        grant: (index, grant) => fake.waits[index]?.resolve({ ok: true, value: grant }),
        fail: (index, failure) => fake.waits[index]?.resolve({ ok: false, failure }),
        codeAnswer: null,
    };
    return fake;
}
