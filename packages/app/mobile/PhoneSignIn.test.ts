/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';

import { OAUTH_DESKTOP_TOKEN_PATH, OAUTH_PHONE_CALLBACK_URL, OAUTH_STATE_PATTERN } from '@githq/github/oauth.js';
import type { OAuthCredentials, OAuthTokenExchangeResult } from '@githq/github/oauth.js';
import { createPromise } from '@nzyme/utils/createPromise.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';
import type { PromiseWrapper } from '@nzyme/utils/createPromise.js';

import { AuthStore } from '@/auth/AuthStore.js';
import { TokenVault } from '@/auth/TokenVault.js';
import { NativeBridge } from '@/desktop/NativeBridge.js';
import type { AuthSessionAnswer, NativeBridgeShape } from '@/desktop/NativeBridge.js';
import type { TestRestAnswer } from '@/testing/createTestSession.js';
import { createTestSession, TEST_START } from '@/testing/createTestSession.js';

import type { PhoneSignInFailure, PhoneSignInState } from './PhoneSignIn.js';
import { PhoneSignIn } from './PhoneSignIn.js';

const GRANT: OAuthTokenExchangeResult = {
    accessToken: 'gho_octocat',
    refreshToken: 'ghr_octocat',
    expiresIn: 28_800,
    scopes: ['repo', 'project', 'read:org'],
};

test("the sheet opens GitHub's consent screen with githq's client ID, the phone's callback, every scope, a state and an S256 challenge of the verifier the exchange sends", async () => {
    const { signIn, sheet, exchanges } = setup();

    const starting = signIn.start();
    await sheet.opened;
    expect(signIn.state).toEqual({ kind: 'authorizing' });

    const url = new URL(sheet.urls[0] ?? '');
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/login/oauth/authorize');
    const state = url.searchParams.get('state') ?? '';
    expect(state).toMatch(OAUTH_STATE_PATTERN);
    expect(Object.fromEntries(url.searchParams)).toEqual({
        client_id: 'Ov23liTestClient0000',
        redirect_uri: OAUTH_PHONE_CALLBACK_URL,
        scope: 'repo project read:org',
        state,
        code_challenge: expect.any(String),
        code_challenge_method: 'S256',
    });

    sheet.answers[0]?.resolve(callback({ code: 'abc123', state }));
    await starting;

    const [exchange] = exchanges;
    expect(exchange?.path).toBe(OAUTH_DESKTOP_TOKEN_PATH);
    expect(exchange?.body).toEqual({
        code: 'abc123',
        redirectUri: OAUTH_PHONE_CALLBACK_URL,
        codeVerifier: expect.stringMatching(/^[A-Za-z0-9._~-]{43,128}$/),
    });
    // The verifier only the exchange gets is the one GitHub has the challenge of.
    const body = exchange?.body;
    const verifier = isPlainObject(body) ? String(body.codeVerifier) : '';
    expect(url.searchParams.get('code_challenge')).toBe(createHash('sha256').update(verifier).digest('base64url'));
});

test('a token with every scope signs in and is kept with its refresh token and expiry; busy while it is traded', async () => {
    const { signIn, sheet, auth, vault, session } = setup();
    const github = createPromise();
    session.github.hold = github.promise;

    const starting = signIn.start();
    await sheet.opened;
    sheet.answers[0]?.resolve(callback({ code: 'abc123', state: sheet.state() }));
    await Bun.sleep(10);
    expect(signIn.state).toEqual({ kind: 'exchanging' });

    github.resolve();
    await starting;

    expect(signIn.state).toEqual({ kind: 'idle' });
    expect(auth.signedIn).toBe(true);
    const expected: OAuthCredentials = {
        accessToken: 'gho_octocat',
        refreshToken: 'ghr_octocat',
        expiresAt: TEST_START + 28_800_000,
        clientId: null,
    };
    expect(vault.read()).toEqual(expected);
});

test('a token GitHub granted with fewer scopes than githq asks for is refused and never kept', async () => {
    const { signIn, sheet, auth, vault, operations } = setup({
        worker: () => ({ status: 200, body: { ...GRANT, scopes: ['repo', 'read:org'] } }),
    });

    const starting = signIn.start();
    await sheet.opened;
    sheet.answers[0]?.resolve(callback({ code: 'abc123', state: sheet.state() }));
    await starting;

    const expected: PhoneSignInState = { kind: 'failed', failure: 'missingScopes' };
    expect(signIn.state).toEqual(expected);
    expect(auth.signedIn).toBe(false);
    expect(vault.read()).toBeNull();
    // Not even shown to GitHub.
    expect(operations()).toEqual([]);
});

test('an address that is not what this attempt asked for signs nothing in and trades nothing', async () => {
    const cases: readonly [(state: string) => AuthSessionAnswer, PhoneSignInFailure][] = [
        // Another attempt's state, or none.
        [() => callback({ code: 'abc123', state: 'x'.repeat(43) }), 'failed'],
        [() => callback({ code: 'abc123' }), 'failed'],
        // No code.
        [state => callback({ state }), 'failed'],
        [state => callback({ code: '', state }), 'failed'],
        // Not the phone's callback.
        [state => ({ url: `https://evil.example/auth/phone/callback?code=abc123&state=${state}` }), 'failed'],
        // Declined on GitHub's page, or refused by GitHub.
        [state => callback({ error: 'access_denied', state }), 'denied'],
        [state => callback({ error: 'redirect_uri_mismatch', state }), 'failed'],
    ];
    for (const [address, failure] of cases) {
        const { signIn, sheet, auth, vault, exchanges } = setup();

        const starting = signIn.start();
        await sheet.opened;
        sheet.answers[0]?.resolve(address(sheet.state()));
        await starting;

        expect(signIn.state).toEqual({ kind: 'failed', failure });
        expect(exchanges).toEqual([]);
        expect(auth.signedIn).toBe(false);
        expect(vault.read()).toBeNull();
    }
});

test("the user's own Cancel goes back to idle with nothing to explain; a sheet that failed is a failure", async () => {
    const cancelled = setup();
    const cancelling = cancelled.signIn.start();
    await cancelled.sheet.opened;
    cancelled.sheet.answers[0]?.reject({ message: 'Cancelled', code: 'cancelled' });
    await cancelling;
    expect(cancelled.signIn.state).toEqual({ kind: 'idle' });
    expect(cancelled.exchanges).toEqual([]);

    const failed = setup();
    const failing = failed.signIn.start();
    await failed.sheet.opened;
    failed.sheet.answers[0]?.reject({ message: 'The sheet did not open', code: 'failed' });
    await failing;
    expect(failed.signIn.state).toEqual({ kind: 'failed', failure: 'failed' });
    expect(failed.exchanges).toEqual([]);
});

test("the Worker's answers to the exchange: unreachable or GitHub unreachable is offline, any other refusal failed", async () => {
    const cases: readonly [TestRestAnswer | undefined, PhoneSignInFailure][] = [
        [undefined, 'offline'],
        [{ status: 502, body: { error: 'github_unreachable' } }, 'offline'],
        [{ status: 400, body: { error: 'bad_verification_code' } }, 'failed'],
        [{ status: 200, body: { nothing: true } }, 'failed'],
    ];
    for (const [answer, failure] of cases) {
        const { signIn, sheet, auth } = setup({ worker: () => answer });

        const starting = signIn.start();
        await sheet.opened;
        sheet.answers[0]?.resolve(callback({ code: 'abc123', state: sheet.state() }));
        await starting;

        expect(signIn.state).toEqual({ kind: 'failed', failure });
        expect(auth.signedIn).toBe(false);
    }
});

test('one sheet at a time: Sign in again while one is open does nothing; Try again after a failure opens a new one', async () => {
    const { signIn, sheet } = setup();

    const starting = signIn.start();
    await sheet.opened;
    await signIn.start();
    expect(sheet.urls).toHaveLength(1);

    sheet.answers[0]?.reject({ message: 'The sheet did not open', code: 'failed' });
    await starting;
    const again = signIn.start();
    await waitForSheets(sheet, 2);
    expect(signIn.state).toEqual({ kind: 'authorizing' });
    sheet.answers[1]?.reject({ message: 'Cancelled', code: 'cancelled' });
    await again;

    signIn.dismiss();
    expect(signIn.state).toEqual({ kind: 'idle' });
});

/** The parameters of {@link setup}. */
interface SetupParams {
    /** What the Worker answers the exchange; {@link GRANT} by default, `undefined` when it cannot be reached. */
    readonly worker?: () => TestRestAnswer | undefined;
}

/** A request the Worker received. */
interface WorkerRequest {
    readonly path: string;
    readonly body: unknown;
}

/** The phone's sign-in over a signed-out session, with GitHub and the Worker faked and the sheet answered by the test. */
function setup(params: SetupParams = {}) {
    const exchanges: WorkerRequest[] = [];
    const session = createTestSession({
        login: null,
        answer: () => undefined,
        answerWorker: (path, body) => {
            exchanges.push({ path, body });
            return params.worker ? params.worker() : { status: 200, body: GRANT };
        },
    });
    const sheet = createFakeSheet();
    session.container.set(NativeBridge, sheet.bridge);

    return {
        session,
        sheet,
        exchanges,
        operations: session.operations,
        signIn: session.container.resolve(PhoneSignIn),
        auth: session.container.resolve(AuthStore),
        vault: session.container.resolve(TokenVault),
    };
}

/** iOS's sign-in sheet of {@link setup}, as the test answers it. */
interface FakeSheet {
    readonly bridge: NativeBridgeShape;
    /** The addresses the sheet was opened with, in order. */
    readonly urls: string[];
    /** Each sheet's answer, in order, for the test to resolve or reject. */
    readonly answers: PromiseWrapper<AuthSessionAnswer>[];
    /** Resolves once the first sheet is open. */
    readonly opened: Promise<void>;
    /** The `state` the last sheet was opened with. */
    state(): string;
}

function createFakeSheet(): FakeSheet {
    const notExpected = () => Promise.reject(new Error('Not expected'));
    const opened = createPromise();
    const fake: FakeSheet = {
        bridge: {
            startAuthSession: url => {
                fake.urls.push(url);
                const answer = createPromise<AuthSessionAnswer>();
                fake.answers.push(answer);
                opened.resolve();
                return answer.promise;
            },
            loadToken: notExpected,
            saveToken: notExpected,
            deleteToken: notExpected,
            openExternal: notExpected,
            startDeviceSignIn: notExpected,
            finishDeviceSignIn: notExpected,
            readJobLog: notExpected,
            uploadAttachment: notExpected,
            cancelAttachment: notExpected,
            startLoopbackSignIn: notExpected,
            finishLoopbackSignIn: notExpected,
            cancelLoopbackSignIn: notExpected,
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
        },
        urls: [],
        answers: [],
        opened: opened.promise,
        state: () => new URL(fake.urls.at(-1) ?? '').searchParams.get('state') ?? '',
    };
    return fake;
}

/** The phone's callback address with `params` in its query. */
function callback(params: Record<string, string>): AuthSessionAnswer {
    return { url: `${OAUTH_PHONE_CALLBACK_URL}?${new URLSearchParams(params).toString()}` };
}

async function waitForSheets(sheet: FakeSheet, count: number) {
    while (sheet.urls.length < count) {
        await Bun.sleep(1);
    }
}
