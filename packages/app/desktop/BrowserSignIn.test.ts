/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';

import { OAUTH_DESKTOP_TOKEN_PATH, OAUTH_STATE_PATTERN } from '@githq/github/oauth.js';
import type { OAuthCredentials, OAuthTokenExchangeResult } from '@githq/github/oauth.js';
import {
    USAGE_STATISTICS_FIELD,
    USAGE_STATISTICS_OFF_KEY,
    USAGE_STATISTICS_OFF_VALUE,
} from '@githq/github/usageStatistics.js';
import { createPromise } from '@nzyme/utils/createPromise.js';
import type { PromiseWrapper } from '@nzyme/utils/createPromise.js';
import { waitUntil } from '@nzyme/utils/waitUntil.js';

import { AuthStore } from '@/auth/AuthStore.js';
import { TokenVault } from '@/auth/TokenVault.js';
import { Browser } from '@/services/Browser.js';
import type { TestRestAnswer } from '@/testing/createTestSession.js';
import { createTestSession, TEST_START } from '@/testing/createTestSession.js';

import type { BrowserSignInFailure, BrowserSignInState } from './BrowserSignIn.js';
import { BrowserSignIn } from './BrowserSignIn.js';
import { NativeBridge } from './NativeBridge.js';
import type { LoopbackCode, LoopbackStarted, LoopbackStartParams, NativeBridgeShape } from './NativeBridge.js';

const PORT = 51_234;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/auth/callback`;
const GRANT: OAuthTokenExchangeResult = {
    accessToken: 'gho_octocat',
    refreshToken: 'ghr_octocat',
    expiresIn: 28_800,
    scopes: ['repo', 'project', 'read:org'],
};

test("GitHub's consent screen opens with githq's client ID, the loopback redirect, every scope, the state the listener checks and an S256 challenge of the verifier the exchange sends", async () => {
    // Random bytes the test can tell apart: 0, 1, 2, … across every call.
    let next = 0;
    const { signIn, loopback, exchanges } = setup({
        getRandomValues: bytes => {
            for (let index = 0; index < bytes.length; index++) {
                bytes[index] = next++ % 256;
            }
        },
    });

    await signIn.start();

    const [started] = loopback.starts;
    const expectedStart: LoopbackStartParams = {
        state: Buffer.from(range(0, 32)).toString('base64url'),
        doneUrl: 'https://githq.dev/auth/desktop',
    };
    expect(loopback.starts).toEqual([expectedStart]);
    expect(started?.state).toMatch(OAUTH_STATE_PATTERN);

    const verifier = Buffer.from(range(32, 64)).toString('base64url');
    const url = new URL(loopback.opened[0] ?? '');
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/login/oauth/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
        client_id: 'Ov23liTestClient0000',
        redirect_uri: REDIRECT_URI,
        scope: 'repo project read:org',
        state: expectedStart.state,
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256',
    });
    expect(url.searchParams.get('code_challenge')).not.toContain('=');
    expect(signIn.state).toEqual({ kind: 'waiting', authorizeUrl: url.href });

    loopback.finishes[0]?.resolve({ code: 'abc123' });
    await waitUntil(() => exchanges.length > 0, { intervalMs: 1, timeoutMs: 1000 });
    expect(exchanges).toEqual([
        { path: OAUTH_DESKTOP_TOKEN_PATH, body: { code: 'abc123', redirectUri: REDIRECT_URI, codeVerifier: verifier } },
    ]);
    expect(verifier).toMatch(/^[A-Za-z0-9._~-]{43,128}$/);
});

test('a token with every scope signs in and is kept with its refresh token and expiry', async () => {
    const { signIn, auth, vault, loopback } = setup();

    await signIn.start();
    loopback.finishes[0]?.resolve({ code: 'abc123' });

    await waitUntil(() => auth.signedIn, { intervalMs: 1, timeoutMs: 1000 });
    expect(auth.viewer?.login).toBe('octocat');
    const expected: OAuthCredentials = {
        accessToken: 'gho_octocat',
        refreshToken: 'ghr_octocat',
        expiresAt: TEST_START + 28_800_000,
        clientId: null,
    };
    expect(vault.read()).toEqual(expected);
});

test('with usage statistics off on this device, the exchange asks the Worker not to count it', async () => {
    const { signIn, loopback, exchanges } = setup({
        localStorage: new Map([[USAGE_STATISTICS_OFF_KEY, USAGE_STATISTICS_OFF_VALUE]]),
    });

    await signIn.start();
    loopback.finishes[0]?.resolve({ code: 'abc123' });

    await waitUntil(() => exchanges.length > 0, { intervalMs: 1, timeoutMs: 1000 });
    expect(exchanges[0]?.body).toMatchObject({ code: 'abc123', [USAGE_STATISTICS_FIELD]: false });
});

test('a token GitHub granted with fewer scopes than githq asks for is refused and never kept', async () => {
    const { signIn, auth, vault, loopback, operations } = setup({
        worker: () => ({ status: 200, body: { ...GRANT, scopes: ['repo', 'read:org'] } }),
    });

    await signIn.start();
    loopback.finishes[0]?.resolve({ code: 'abc123' });

    await waitUntil(() => signIn.state.kind === 'failed', { intervalMs: 1, timeoutMs: 1000 });
    const expected: BrowserSignInState = { kind: 'failed', failure: 'missingScopes' };
    expect(signIn.state).toEqual(expected);
    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
    // Not even shown to GitHub.
    expect(operations()).toEqual([]);
});

test('a code arriving after the attempt was cancelled is dropped, and cancelling closes the port', async () => {
    const { signIn, auth, vault, loopback, exchanges } = setup();

    await signIn.start();
    signIn.cancel();
    expect(signIn.state).toEqual({ kind: 'idle' });
    expect(loopback.cancels).toBe(1);

    loopback.finishes[0]?.resolve({ code: 'abc123' });
    await Bun.sleep(10);

    expect(signIn.state).toEqual({ kind: 'idle' });
    expect(exchanges).toEqual([]);
    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
});

test('cancelled while GitHub is saying whose the token is: nothing is kept', async () => {
    const { signIn, auth, vault, loopback, session, operations } = setup();
    const github = createPromise();
    session.github.hold = github.promise;

    await signIn.start();
    loopback.finishes[0]?.resolve({ code: 'abc123' });
    await waitUntil(() => operations().length === 1, { intervalMs: 1, timeoutMs: 1000 });
    signIn.cancel();
    github.resolve();
    await Bun.sleep(10);

    expect(signIn.state).toEqual({ kind: 'idle' });
    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
});

test('a new attempt supersedes the one before it: a code the old one brings back is not traded', async () => {
    const { signIn, auth, loopback, exchanges } = setup();

    await signIn.start();
    await signIn.start();
    loopback.finishes[0]?.resolve({ code: 'old' });
    await Bun.sleep(10);

    expect(exchanges).toEqual([]);
    expect(signIn.state.kind).toBe('waiting');

    loopback.finishes[1]?.resolve({ code: 'new' });
    await waitUntil(() => auth.signedIn, { intervalMs: 1, timeoutMs: 1000 });
    expect(exchanges.map(exchange => exchange.body)).toEqual([expect.objectContaining({ code: 'new' })]);
});

test('cancelled while the port opens: the port is closed once open, and GitHub is not opened', async () => {
    const { signIn, loopback } = setup();
    const opening = createPromise<LoopbackStarted>();
    loopback.startAnswer = () => opening.promise;

    const starting = signIn.start();
    await waitUntil(() => loopback.starts.length === 1, { intervalMs: 1, timeoutMs: 1000 });
    signIn.cancel();
    opening.resolve({ port: PORT });
    await starting;

    expect(signIn.state).toEqual({ kind: 'idle' });
    expect(loopback.opened).toEqual([]);
    expect(loopback.cancels).toBe(2);
});

test('every way the browser comes back without a code ends in a failure that offers to sign in again', async () => {
    const cases = [
        ['denied', 'denied'],
        ['timedOut', 'timedOut'],
        ['failed', 'failed'],
        ['superseded', 'failed'],
        [new Error('IPC'), 'failed'],
    ] as const;
    for (const [error, failure] of cases) {
        const { signIn, loopback, exchanges } = setup();

        await signIn.start();
        loopback.finishes[0]?.reject(error);

        await waitUntil(() => signIn.state.kind === 'failed', { intervalMs: 1, timeoutMs: 1000 });
        expect(signIn.state).toEqual({ kind: 'failed', failure });
        expect(exchanges).toEqual([]);
    }
});

test("the Worker's answers to the exchange: unreachable or GitHub unreachable is offline, any other refusal failed", async () => {
    const cases: readonly [TestRestAnswer | undefined, BrowserSignInFailure][] = [
        [undefined, 'offline'],
        [{ status: 502, body: { error: 'github_unreachable' } }, 'offline'],
        [{ status: 400, body: { error: 'bad_verification_code' } }, 'failed'],
        [{ status: 503, body: { error: 'not_configured' } }, 'failed'],
        [{ status: 200, body: { nothing: true } }, 'failed'],
    ];
    for (const [answer, failure] of cases) {
        const { signIn, auth, loopback } = setup({ worker: () => answer });

        await signIn.start();
        loopback.finishes[0]?.resolve({ code: 'abc123' });

        await waitUntil(() => signIn.state.kind === 'failed', { intervalMs: 1, timeoutMs: 1000 });
        expect(signIn.state).toEqual({ kind: 'failed', failure });
        expect(auth.signedIn).toBe(false);
    }
});

test('a port that cannot be opened fails the attempt before GitHub opens', async () => {
    const { signIn, loopback } = setup();
    loopback.startAnswer = () => rejectWith<LoopbackStarted>('failed');

    await signIn.start();

    expect(signIn.state).toEqual({ kind: 'failed', failure: 'failed' });
    expect(loopback.opened).toEqual([]);
});

test('a browser that cannot be opened fails the attempt and closes its port, at the start and on "Open GitHub again"', async () => {
    const atStart = setup();
    atStart.loopback.openFails = true;

    await atStart.signIn.start();

    expect(atStart.signIn.state).toEqual({ kind: 'failed', failure: 'noBrowser' });
    expect(atStart.loopback.cancels).toBe(1);
    expect(atStart.loopback.finishes).toEqual([]);

    const again = setup();
    await again.signIn.start();
    again.loopback.openFails = true;
    await again.signIn.reopen();

    expect(again.signIn.state).toEqual({ kind: 'failed', failure: 'noBrowser' });
    expect(again.loopback.cancels).toBe(1);
    // A code that still came would not be traded.
    again.loopback.finishes[0]?.resolve({ code: 'abc123' });
    await Bun.sleep(10);
    expect(again.exchanges).toEqual([]);
});

test('"Open GitHub again" opens the same consent screen, for the same attempt', async () => {
    const { signIn, loopback } = setup();

    await signIn.start();
    await signIn.reopen();

    expect(loopback.opened).toHaveLength(2);
    const [first, second] = loopback.opened;
    expect(second).toBe(first);
    expect(loopback.starts).toHaveLength(1);
    expect(signIn.state).toEqual({ kind: 'waiting', authorizeUrl: first ?? '' });
});

/** The parameters of {@link setup}. */
interface SetupParams {
    /** What the Worker answers the exchange; {@link GRANT} by default, `undefined` when it cannot be reached. */
    readonly worker?: () => TestRestAnswer | undefined;
    /** The browser's random bytes; the system's by default. */
    readonly getRandomValues?: (bytes: Uint8Array<ArrayBuffer>) => void;
    readonly localStorage?: Map<string, string>;
}

/** A request the Worker received. */
interface WorkerRequest {
    readonly path: string;
    readonly body: unknown;
}

/** The browser sign-in over a signed-out session, with GitHub and the Worker faked and the native side answered by the test. */
function setup(params: SetupParams = {}) {
    const exchanges: WorkerRequest[] = [];
    const session = createTestSession({
        login: null,
        answer: () => undefined,
        localStorage: params.localStorage,
        answerWorker: (path, body) => {
            exchanges.push({ path, body });
            return params.worker ? params.worker() : { status: 200, body: GRANT };
        },
    });
    if (params.getRandomValues) {
        session.container.set(Browser, {
            ...session.container.resolve(Browser),
            getRandomValues: params.getRandomValues,
        });
    }
    const loopback = createFakeLoopback();
    session.container.set(NativeBridge, loopback.bridge);

    return {
        session,
        loopback,
        exchanges,
        operations: session.operations,
        signIn: session.container.resolve(BrowserSignIn),
        auth: session.container.resolve(AuthStore),
        vault: session.container.resolve(TokenVault),
    };
}

/** The native side of {@link setup}: the loopback commands and the system browser, as the test answers them. */
interface FakeLoopback {
    readonly bridge: NativeBridgeShape;
    /** What each `loopback_start` was given, in order. */
    readonly starts: LoopbackStartParams[];
    /** Each `loopback_finish`, in order, for the test to resolve or reject. */
    readonly finishes: PromiseWrapper<LoopbackCode>[];
    /** The pages opened in the system browser, in order. */
    readonly opened: string[];
    /** How many times `loopback_cancel` ran. */
    cancels: number;
    /** `loopback_start` answers what this returns when set; {@link PORT} at once otherwise. */
    startAnswer: (() => Promise<LoopbackStarted>) | null;
    /** `open_external` rejects, as when the browser cannot be opened. */
    openFails: boolean;
}

function createFakeLoopback(): FakeLoopback {
    const notExpected = () => Promise.reject(new Error('Not expected'));
    const fake: FakeLoopback = {
        bridge: {
            startLoopbackSignIn: start => {
                fake.starts.push(start);
                return fake.startAnswer?.() ?? Promise.resolve({ port: PORT });
            },
            finishLoopbackSignIn: () => {
                const finish = createPromise<LoopbackCode>();
                fake.finishes.push(finish);
                return finish.promise;
            },
            cancelLoopbackSignIn: () => {
                fake.cancels++;
                return Promise.resolve();
            },
            openExternal: url => {
                if (fake.openFails) {
                    return rejectWith<void>('failed');
                }

                fake.opened.push(url);
                return Promise.resolve();
            },
            loadToken: notExpected,
            saveToken: notExpected,
            deleteToken: notExpected,
            startDeviceSignIn: notExpected,
            finishDeviceSignIn: notExpected,
            readJobLog: notExpected,
            uploadAttachment: notExpected,
            cancelAttachment: notExpected,
            onUpdateState: notExpected,
            checkForUpdate: notExpected,
            setUpdateStream: notExpected,
            updateStatus: notExpected,
            restartToUpdate: notExpected,
            onWindowResized: notExpected,
            isFullscreen: notExpected,
            onScrollPhase: notExpected,
            takeOpenedLink: notExpected,
            onLinkOpened: notExpected,
            onCloseWindowPressed: notExpected,
            startAuthSession: notExpected,
        },
        starts: [],
        finishes: [],
        opened: [],
        cancels: 0,
        startAnswer: null,
        openFails: false,
    };
    return fake;
}

/** A promise rejected as the native side rejects: with the bare error code. */
function rejectWith<T>(code: string): Promise<T> {
    const rejected = createPromise<T>();
    rejected.reject(code);
    return rejected.promise;
}

/** The bytes `from`, `from + 1`, … up to `to`, not included. */
function range(from: number, to: number): number[] {
    return Array.from({ length: to - from }, (_, index) => from + index);
}
