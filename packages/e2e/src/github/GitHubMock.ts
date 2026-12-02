import type { BrowserContext, Page, Request, Route } from '@playwright/test';

import { ATTACHMENTS_PATH } from '@githq/github/attachments.js';
import type { Sdk } from '@githq/github/generated.gen.js';
import type { GitHubGraphQLErrorEntry } from '@githq/github/GitHubApiError.js';
import {
    OAUTH_DESKTOP_TOKEN_PATH,
    OAUTH_DEVICE_CODE_PATH,
    OAUTH_DEVICE_TOKEN_PATH,
    OAUTH_REFRESH_PATH,
    OAUTH_REVOKE_PATH,
    OAUTH_TOKEN_PATH,
} from '@githq/github/oauth.js';
import type {
    OAuthDeviceCode,
    OAuthDeviceFailureCode,
    OAuthDevicePending,
    OAuthTokenExchangeResult,
} from '@githq/github/oauth.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';

/** A GraphQL operation the app sends: a method of the generated SDK (`packages/github/src/operations`). */
export type GitHubOperationName = keyof Sdk;

/** The `data` GitHub answers an operation with, as the generated SDK types it. */
export type GitHubOperationData<TName extends GitHubOperationName> = Awaited<ReturnType<Sdk[TName]>>;

/** An operation as the app sent it, for a handler to answer by. */
export interface GitHubGraphQLRequest {
    /**
     * The variables the app sent. Untyped on purpose: they are what the test checks, not what it may assume.
     */
    readonly variables: Readonly<Record<string, unknown>>;
    /** The token from the `Authorization` header, or `null` without one. */
    readonly token: string | null;
}

/**
 * What an operation is answered with: its `data`, its data in part ({@link GitHubPartialAnswer}), or GitHub
 * refusing the request ({@link GitHubHttpError}).
 */
export type GitHubGraphQLAnswer<TName extends GitHubOperationName> =
    | GitHubOperationData<TName>
    | GitHubPartialAnswer<TName>
    | GitHubHttpError;

/** An operation's answer, or a function making it per request; it may wait (to hold an answer back). */
export type GitHubGraphQLHandler<TName extends GitHubOperationName> =
    | GitHubGraphQLAnswer<TName>
    | ((request: GitHubGraphQLRequest) => GitHubGraphQLAnswer<TName> | Promise<GitHubGraphQLAnswer<TName>>);

/** A page of `github.com` as a test answers it: a redirect back to the app, usually. */
export interface GitHubWebAnswer {
    readonly status: number;
    readonly headers?: Readonly<Record<string, string>>;
    readonly body?: string;
}

/** A REST call of GitHub's API as a test answers it ({@link GitHubMock.rest}): its status, JSON, ETag and Link. */
export interface GitHubRestAnswer {
    readonly status: number;
    /** The body; none for a `304`. */
    readonly json?: unknown;
    /** A plain text body instead of JSON: a job's log. */
    readonly text?: string;
    /** The `ETag` header, which the app sends back as `If-None-Match`. */
    readonly etag?: string;
    /** The `Link` header: where the next page of a list is (`<…&page=2>; rel="next"`). */
    readonly link?: string;
}

/** A REST call as the app made it, for a handler to answer by. */
export interface GitHubRestRequest {
    readonly url: URL;
    /** The `If-None-Match` header, or `null`. */
    readonly ifNoneMatch: string | null;
    /** The JSON body (a `PUT`'s, a `POST`'s); `undefined` without one. */
    readonly body: unknown;
}

/** A GraphQL operation the mock answered, as the app sent it ({@link GitHubMock.graphqlCalls}). */
export interface GitHubGraphQLCall {
    readonly name: GitHubOperationName;
    readonly variables: Readonly<Record<string, unknown>>;
}

/** A REST call the mock answered through {@link GitHubMock.rest}, and its status ({@link GitHubMock.restCalls}). */
export interface GitHubRestCall extends GitHubRestRequest {
    readonly method: string;
    readonly status: number;
}

/**
 * What the app's token exchange (`POST /api/auth/token`) and its refresh (`POST /api/auth/refresh`) answer when they
 * succeed. Without a refresh token and an expiry, the token never expires, as a pasted development token.
 */
export interface GitHubTokenExchange {
    readonly accessToken: string;
    readonly refreshToken?: string | null;
    /** Seconds until the access token expires. */
    readonly expiresIn?: number | null;
    readonly scopes: readonly string[];
}

/**
 * A file the app uploads to GitHub's user attachments (`POST /api/attachments`, which the Worker passes on to
 * `uploads.github.com`), as the mock read it from the request it checked.
 */
export interface GitHubAttachmentUpload {
    /** The token from the `Authorization: token <t>` header, the only form GitHub accepts there. */
    readonly token: string;
    /** `repository_id`: the repository's `databaseId`. */
    readonly repositoryId: number;
    /** `name`: the file's name. */
    readonly name: string;
    /** `content_type`: the file's MIME type. */
    readonly contentType: string;
    /** The file's bytes, sent as they are. */
    readonly body: Buffer;
}

/** What an upload is answered with: the attachment's URL (`https://github.com/user-attachments/assets/<uuid>`), or GitHub refusing it. */
export type GitHubAttachmentAnswer = string | GitHubHttpError;

/** GitHub's GraphQL allowance, sent with every answer as `x-ratelimit-*`. */
/**
 * The Worker relaying GitHub's refusal of a Device Flow request (`POST /api/auth/device/code` or `…/device/token`):
 * `400` with the error code — the user denied the code, it expired, or GitHub knows no such app.
 */
export class GitHubDeviceFailure {
    constructor(readonly error: OAuthDeviceFailureCode) {}
}

/**
 * What the Worker answers a Device Flow poll (`POST /api/auth/device/token`) with: `'pending'` while the user has not
 * approved the code yet, the token once they have ({@link GitHubTokenExchange}: one with a refresh token or an expiry,
 * or narrower scopes, as an organization's app may issue), or a refusal.
 */
export type GitHubDevicePoll = 'pending' | GitHubTokenExchange | GitHubDeviceFailure;

/** A device code as the Worker answers `POST /api/auth/device/code`: polled every 0.1 s, so the tests do not wait. */
export const SAMPLE_DEVICE_CODE: OAuthDeviceCode = {
    deviceCode: '3584d83530557fdd1f46af8289938c8ef79f9dc5',
    userCode: 'WDJB-MJHT',
    verificationUri: 'https://github.com/login/device',
    expiresIn: 900,
    interval: 0.1,
};

export interface GitHubMockRateLimit {
    limit: number;
    remaining: number;
    resetAt: Date;
}

/** An issue or pull request a search finds, as `GET /search/issues` lists it. */
export interface GitHubSearchHit {
    /** The GraphQL node id, which the app then reads the item by. */
    readonly nodeId: string;
    readonly updatedAt: string;
    readonly number: number;
    /** `owner/name`. */
    readonly repository: string;
    readonly isPullRequest: boolean;
}

/**
 * GitHub refusing a request with an HTTP status — `new GitHubHttpError(401, 'Bad credentials')` for a token it
 * no longer accepts — answered as GitHub does: the status and `{ message }`.
 */
export class GitHubHttpError {
    constructor(
        readonly status: number,
        readonly message: string,
    ) {}
}

/** What a search answers ({@link GitHubMock.searchIssues}). */
type GitHubSearchAnswer = readonly GitHubSearchHit[] | GitHubHttpError | undefined;

/** A GraphQL answer's body as GitHub sends it. */
export interface GitHubGraphQLBody {
    readonly data: unknown;
    readonly errors?: readonly GitHubGraphQLErrorEntry[];
}

/**
 * A query answered in part, as GitHub answers a node that is gone or hidden, or a field the token may not read:
 * the data with `null` there, and an error whose `path` points at it (`NOT_FOUND` at `['nodes', 1]`).
 */
export class GitHubPartialAnswer<TName extends GitHubOperationName> {
    constructor(
        readonly data: GitHubOperationData<TName>,
        readonly errors: readonly GitHubGraphQLErrorEntry[],
    ) {}

    /** The answer's body: `errors` only when there are some, as GitHub leaves it out. */
    toBody(): GitHubGraphQLBody {
        return this.errors.length > 0 ? { data: this.data, errors: this.errors } : { data: this.data };
    }
}

const GRAPHQL_URL = 'https://api.github.com/graphql';
const SEARCH_ISSUES_URL = 'https://api.github.com/search/issues';
const API_HOST = 'api.github.com';
/** The user's settings repository (`GET /repos/<login>/githq-settings`), which every first sign-in looks for. */
const SETTINGS_REPOSITORY_PATH = /^\/repos\/[^/]+\/githq-settings$/;

/** GitHub's hosts, subdomains included: nothing of the tests may reach them. */
const GITHUB_HOSTS = ['github.com', 'githubusercontent.com', 'githubassets.com'];

/** Where the avatars are: answered with one picture whatever the user. */
const AVATARS_HOST = 'avatars.githubusercontent.com';

/** The app's Worker, whose redirects to GitHub are answered by the mock. */
const WORKER_PATH = '/api/';

/** The headers GitHub's API lets a page read across origins (`access-control-expose-headers`). */
const EXPOSED_HEADERS =
    'ETag, Link, Location, Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Resource, X-RateLimit-Reset';

/** A 1×1 PNG, the avatar of every user. */
const AVATAR_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/cfMJ6QAAAABJRU5ErkJggg==',
    'base64',
);

/**
 * GitHub for the e2e tests: every request a browser context makes to a GitHub host is answered here, from
 * what the test registered — GraphQL operations by name ({@link graphql}), `github.com` pages by path
 * ({@link web}), avatars with one picture. GitHub itself is never reached.
 *
 * A request nobody registered is aborted — the app sees a network failure — and recorded;
 * {@link assertAllRouted} then throws, naming each one, which the `github` fixture does after every test.
 * So a test whose app calls something the test did not expect fails, even when the app swallows the error.
 *
 * The Worker's half of the sign-in is the one call to GitHub that a browser does not make: the Worker trades
 * the code for a token at `github.com`. Its endpoint (`POST /api/auth/token`) is therefore answered in the
 * browser too ({@link tokenExchange}), and unrouted like any other until a test registers it — so the Worker
 * never calls GitHub during the tests. So is its revocation of a token on signing out (`POST /api/auth/revoke`),
 * always answered `204` and recorded ({@link revokedTokens}), and its renewal of an expiring token
 * (`POST /api/auth/refresh`), answered for the refresh tokens a test registers ({@link tokenRefresh}), and the two
 * requests of the Device Flow of an organization's own app it relays (`POST /api/auth/device/code`, `…/device/token`),
 * answered as a test says ({@link deviceCode}, {@link devicePoll}) and recorded, and its pass-through of a file's
 * upload (`POST /api/attachments`), checked and answered as a test says ({@link attachments}). The Worker's other way to GitHub, the redirect to its consent screen, is answered like a request to that screen (Chromium would
 * not route it).
 *
 * The issue search (`GET /search/issues`), which every signed-in app polls for "my work", is always answered:
 * from {@link searchIssues}, finding nothing until a test says otherwise — a query it does not know is unrouted.
 * A test of "my work" sets it, and the item reads, from a {@link GitHubWorld}.
 *
 * {@link holdAnswers} keeps every answer back until {@link releaseAnswers} — to see what the app shows before
 * GitHub has said anything, as after a reload on a slow connection.
 *
 * Other REST endpoints — the conditional requests that poll tracked repositories and projects — are answered by
 * method and path ({@link rest}); one not registered is unrouted. The settings repository, which every first
 * sign-in looks for (`GET /repos/<login>/githq-settings`), is the exception: until a test registers it, there is none
 * (404).
 *
 * To extend: a new GraphQL operation needs nothing here (its name and `data` type come from the generated SDK).
 */
export class GitHubMock {
    /** The allowance every GraphQL answer reports; set it to see the status bar change. */
    rateLimit: GitHubMockRateLimit = {
        limit: 5000,
        remaining: 4812,
        resetAt: new Date(Date.now() + 45 * 60_000),
    };

    /** What the search allowance (30 a minute) reports. */
    searchRateLimit: GitHubMockRateLimit = {
        limit: 30,
        remaining: 29,
        resetAt: new Date(Date.now() + 60_000),
    };

    /**
     * What a search finds by its query (`is:open is:pr author:@me archived:false`); nothing by default.
     * `undefined` for a query the test did not expect: the search is unrouted. A {@link GitHubHttpError} is GitHub
     * refusing it. It may wait, to hold a search back.
     */
    searchIssues: (q: string) => GitHubSearchAnswer | Promise<GitHubSearchAnswer> = () => [];

    private readonly operations = new Map<GitHubOperationName, (request: GitHubGraphQLRequest) => Promise<unknown>>();
    private readonly documents = new Map<string, (request: GitHubGraphQLRequest) => Promise<GitHubGraphQLBody>>();
    private readonly pages = new Map<string, (url: URL) => GitHubWebAnswer>();
    private readonly answeredGraphQL: GitHubGraphQLCall[] = [];
    private readonly answeredRest: GitHubRestCall[] = [];
    private readonly restHandlers = new Map<
        string,
        (request: GitHubRestRequest) => GitHubRestAnswer | Promise<GitHubRestAnswer>
    >();
    private readonly restPatterns: {
        method: string;
        pattern: RegExp;
        handler: (request: GitHubRestRequest, match: RegExpExecArray) => GitHubRestAnswer;
    }[] = [];
    private attachmentHandler:
        | ((upload: GitHubAttachmentUpload) => GitHubAttachmentAnswer | Promise<GitHubAttachmentAnswer>)
        | null = null;
    private tokenExchangeAnswer: GitHubTokenExchange | GitHubHttpError | null = null;
    private readonly revoked: string[] = [];
    private readonly revocations: object[] = [];
    private readonly exchanges: object[] = [];
    private readonly desktopExchanges: object[] = [];
    /** What each refresh token not spent yet is renewed with ({@link tokenRefresh}). */
    private readonly refreshAnswers = new Map<string, GitHubTokenExchange>();
    private readonly refreshes: object[] = [];
    private deviceCodeAnswer: OAuthDeviceCode | GitHubDeviceFailure | null = null;
    private devicePollAnswer: GitHubDevicePoll | null = null;
    private readonly deviceCodeRequests: object[] = [];
    private readonly devicePollRequests: object[] = [];
    private readonly unrouted: string[] = [];
    private readonly apiRequestsByPage = new Map<Page, string[]>();
    /** While answers are held: settles when they are released. */
    private held: { readonly released: Promise<void>; readonly release: () => void } | null = null;
    private heldCount = 0;

    /** Answers every GitHub request of `context` from this mock, from now on. */
    async install(context: BrowserContext): Promise<void> {
        await context.route(
            url => isGitHubHost(url.hostname),
            route => this.handleGitHub(route),
        );
        await context.route(
            url => url.pathname.startsWith(WORKER_PATH) && !isGitHubHost(url.hostname),
            route => this.handleWorker(route),
        );
        await context.route(
            // The app's token exchange, which the Worker forwards to `github.com`: answered in the browser instead.
            url => url.pathname === OAUTH_TOKEN_PATH,
            route => this.handleTokenExchange(route, this.exchanges),
        );
        await context.route(
            // The desktop app's exchange of its browser sign-in's code, forwarded to `github.com` too: the same answer.
            url => url.pathname === OAUTH_DESKTOP_TOKEN_PATH,
            route => this.handleTokenExchange(route, this.desktopExchanges),
        );
        await context.route(
            // The revocation on signing out, which the Worker forwards to GitHub's API: answered in the browser too.
            url => url.pathname === OAUTH_REVOKE_PATH,
            route => this.handleRevocation(route),
        );
        await context.route(
            // The renewal of an expiring token, which the Worker forwards to `github.com`: answered in the browser too.
            url => url.pathname === OAUTH_REFRESH_PATH,
            route => this.handleRefresh(route),
        );
        await context.route(
            // The Device Flow of an organization's own app, which the Worker relays to `github.com`: answered here too.
            url => url.pathname === OAUTH_DEVICE_CODE_PATH,
            route => this.handleDeviceCode(route),
        );
        await context.route(
            url => url.pathname === OAUTH_DEVICE_TOKEN_PATH,
            route => this.handleDevicePoll(route),
        );
        await context.route(
            // The upload of a file, which the Worker passes on to `uploads.github.com`: answered in the browser too.
            url => url.pathname === ATTACHMENTS_PATH,
            route => this.handleAttachment(route),
        );
    }

    /** The tokens the app asked the Worker to revoke (`POST /api/auth/revoke`), oldest first. */
    get revokedTokens(): readonly string[] {
        return this.revoked;
    }

    /** The whole bodies of the app's revocations (`POST /api/auth/revoke`), oldest first: the token and what else it says. */
    get revocationBodies(): readonly object[] {
        return this.revocations;
    }

    /** The whole bodies of the web app's token exchanges (`POST /api/auth/token`), oldest first. */
    get tokenExchangeBodies(): readonly object[] {
        return this.exchanges;
    }

    /**
     * The whole bodies of the desktop app's exchanges of its browser sign-in's code (`POST /api/auth/desktop/token`),
     * oldest first: the code, the `redirectUri` and the PKCE verifier.
     */
    get desktopTokenExchangeBodies(): readonly object[] {
        return this.desktopExchanges;
    }

    /** The whole bodies of the app's requests for a device code (`POST /api/auth/device/code`), oldest first. */
    get deviceCodeBodies(): readonly object[] {
        return this.deviceCodeRequests;
    }

    /** The whole bodies of the app's polls of the Device Flow (`POST /api/auth/device/token`), oldest first. */
    get devicePollBodies(): readonly object[] {
        return this.devicePollRequests;
    }

    /**
     * The whole bodies of the app's renewals (`POST /api/auth/refresh`) that were answered, oldest first: the refresh
     * token and what else it says.
     */
    get refreshBodies(): readonly object[] {
        return this.refreshes;
    }

    /**
     * Answers the GraphQL operation `name` (`query Viewer { … }`) with `handler` — its `data`, a
     * {@link GitHubHttpError}, or a function of the request — replacing what was registered for it before.
     */
    graphql<TName extends GitHubOperationName>(name: TName, handler: GitHubGraphQLHandler<TName>): void {
        this.operations.set(name, async request => (typeof handler === 'function' ? await handler(request) : handler));
    }

    /**
     * Answers an operation written by hand, which the SDK doesn't type as its aliases vary in number
     * (`readReviewBlobOids()` in `packages/github/src/readReviewBlobs.ts`), with the body of GitHub's answer.
     */
    graphqlDocument(
        name: string,
        handler: (request: GitHubGraphQLRequest) => GitHubGraphQLBody | Promise<GitHubGraphQLBody>,
    ): void {
        this.documents.set(name, async request => await handler(request));
    }

    /**
     * Answers the REST call `method path` of GitHub's API (`GET /repos/acme/api/issues`), whatever its query, with
     * `handler` — replacing what was registered for it before.
     */
    rest(
        method: string,
        path: string,
        handler: (request: GitHubRestRequest) => GitHubRestAnswer | Promise<GitHubRestAnswer>,
    ): void {
        this.restHandlers.set(`${method} ${path}`, handler);
    }

    /**
     * Answers the REST calls `method <any path matching pattern>` with `handler`, as {@link rest} does; a path it has an
     * exact answer for takes that, and of patterns matching the same path the latest does, as a second {@link rest} for a
     * path replaces the first. For paths with an id in them, whose every id must be answered, known or not.
     */
    restMatching(
        method: string,
        pattern: RegExp,
        handler: (request: GitHubRestRequest, match: RegExpExecArray) => GitHubRestAnswer,
    ): void {
        this.restPatterns.unshift({ method, pattern, handler });
    }

    /** The GraphQL operations answered so far, oldest first — to check what the app asked GitHub, and what not. */
    get graphqlCalls(): readonly GitHubGraphQLCall[] {
        return this.answeredGraphQL;
    }

    /** The REST calls answered through {@link rest} so far, oldest first, with the status each was answered with. */
    get restCalls(): readonly GitHubRestCall[] {
        return this.answeredRest;
    }

    /**
     * The requests to GitHub's API that `page` made so far, oldest first: a GraphQL operation by its name
     * (`Viewer`), a REST call as `<method> <path>` (`GET /search/issues`) — to tell which of several tabs asked.
     */
    apiRequestsOf(page: Page): readonly string[] {
        return this.apiRequestsByPage.get(page) ?? [];
    }

    /** Answers the `github.com` page at `path` (`/login/oauth/authorize`) by its full address. */
    web(path: string, handler: (url: URL) => GitHubWebAnswer): void {
        this.pages.set(path, handler);
    }

    /**
     * Answers the app's uploads of a file (`POST /api/attachments`) as the Worker would after passing them to GitHub.
     * Only a request GitHub would take reaches `handler` — a `token` authorization, a numeric `repository_id`, a name, a
     * content type and a body; any other is answered `400` and fails the test ({@link assertAllRouted}). Without a
     * handler, every upload is unrouted.
     */
    attachments(
        handler: (upload: GitHubAttachmentUpload) => GitHubAttachmentAnswer | Promise<GitHubAttachmentAnswer>,
    ): void {
        this.attachmentHandler = handler;
    }

    /**
     * Answers the app's token exchange (`POST /api/auth/token`, and the desktop app's `POST /api/auth/desktop/token`) as
     * the Worker would after asking GitHub.
     */
    tokenExchange(answer: GitHubTokenExchange | GitHubHttpError): void {
        this.tokenExchangeAnswer = answer;
    }

    /**
     * Answers the app's requests for a device code (`POST /api/auth/device/code`) as the Worker would after asking
     * GitHub, from now on.
     */
    deviceCode(answer: OAuthDeviceCode | GitHubDeviceFailure = SAMPLE_DEVICE_CODE): void {
        this.deviceCodeAnswer = answer;
    }

    /**
     * Answers every poll of the Device Flow (`POST /api/auth/device/token`) from now on as the Worker would after asking
     * GitHub: `'pending'` until the test approves the code with a token, say.
     */
    devicePoll(answer: GitHubDevicePoll): void {
        this.devicePollAnswer = answer;
    }

    /**
     * Answers the app's renewal of its token (`POST /api/auth/refresh`) with `refreshToken` as the Worker would after
     * asking GitHub: `answer` once, as GitHub spends a refresh token on its first use. A refresh token never registered,
     * or spent, is unrouted.
     */
    tokenRefresh(refreshToken: string, answer: GitHubTokenExchange): void {
        this.refreshAnswers.set(refreshToken, answer);
    }

    /**
     * Keeps every GitHub request waiting, answered or refused only once {@link releaseAnswers} is called. A
     * test that holds answers releases them before it ends: a request still waiting when the browser closes
     * cannot be answered.
     */
    holdAnswers(): void {
        if (this.held) {
            return;
        }

        let release = () => {};
        const released = new Promise<void>(resolve => {
            release = resolve;
        });
        this.held = { released, release };
    }

    /** How many requests wait for {@link releaseAnswers} now. */
    get heldRequests(): number {
        return this.heldCount;
    }

    /** Answers the requests held since {@link holdAnswers}, and every request from now on, at once. */
    releaseAnswers(): void {
        this.held?.release();
        this.held = null;
    }

    /** Throws when any request was left unanswered, naming each; then forgets them. */
    assertAllRouted(): void {
        if (this.unrouted.length === 0) {
            return;
        }

        const requests = this.unrouted.splice(0);
        throw new Error(
            `The app made GitHub requests the test did not mock (GitHubMock):\n${requests.map(request => `- ${request}`).join('\n')}`,
        );
    }

    private async handleGitHub(route: Route) {
        const request = route.request();
        this.recordApiRequest(request);
        await this.waitForRelease();
        await this.answerGitHub(route, request.method(), new URL(request.url()));
    }

    /**
     * The app's Worker (`/api/*`), asked for real; a redirect of it to GitHub (`/api/auth/authorize` to the
     * consent screen) is answered here instead of followed — Chromium does not route a redirect's target, so
     * the browser would otherwise open the real `github.com`.
     */
    private async handleWorker(route: Route) {
        const response = await route.fetch({ maxRedirects: 0 });
        const location = response.headers().location;
        const target = location === undefined ? undefined : new URL(location, route.request().url());
        if (target && isGitHubHost(target.hostname)) {
            await this.waitForRelease();
            await this.answerGitHub(route, 'GET', target);
            return;
        }

        await route.fulfill({ response });
    }

    private recordApiRequest(request: Request) {
        const url = new URL(request.url());
        if (url.hostname !== API_HOST || request.serviceWorker()) {
            return;
        }

        const page = request.frame().page();
        const name =
            url.href === GRAPHQL_URL
                ? (readOperationName(readQuery(parseJson(request.postData()))) ?? '(no name)')
                : `${request.method()} ${url.pathname}`;
        const requests = this.apiRequestsByPage.get(page) ?? [];
        requests.push(name);
        this.apiRequestsByPage.set(page, requests);
    }

    private async waitForRelease() {
        if (!this.held) {
            return;
        }

        this.heldCount++;
        try {
            await this.held.released;
        } finally {
            this.heldCount--;
        }
    }

    /** Answers `route` as GitHub would answer `method url` — the request's own, or a redirect's target. */
    private async answerGitHub(route: Route, method: string, url: URL) {
        if (url.href === GRAPHQL_URL && method === 'POST') {
            await this.handleGraphQL(route);
            return;
        }

        if (`${url.origin}${url.pathname}` === SEARCH_ISSUES_URL && method === 'GET') {
            await this.handleSearch(route, url);
            return;
        }

        const rest =
            url.hostname === API_HOST
                ? (this.restHandlers.get(`${method} ${url.pathname}`) ??
                  this.findRestPattern(method, url.pathname) ??
                  (method === 'GET' && SETTINGS_REPOSITORY_PATH.test(url.pathname) ? answerNoRepository : undefined))
                : undefined;
        if (rest) {
            const request = route.request();
            const ifNoneMatch = (await request.allHeaders())['if-none-match'] ?? null;
            const body = parseJson(request.postData());
            const answer = await rest({ url, ifNoneMatch, body });
            this.answeredRest.push({ method, url, ifNoneMatch, body, status: answer.status });
            const { json, ...fulfilled } = this.apiAnswer(answer.status, answer.json, 'core', this.rateLimit);
            await route.fulfill({
                ...fulfilled,
                ...(answer.text === undefined ? { json } : { body: answer.text, contentType: 'text/plain' }),
                headers: {
                    ...fulfilled.headers,
                    ...(answer.etag === undefined ? {} : { etag: answer.etag }),
                    ...(answer.link === undefined ? {} : { link: answer.link }),
                },
            });
            return;
        }

        if (url.hostname === AVATARS_HOST && method === 'GET') {
            await route.fulfill({ status: 200, contentType: 'image/png', body: AVATAR_PNG });
            return;
        }

        const page = url.hostname === 'github.com' ? this.pages.get(url.pathname) : undefined;
        if (page) {
            const answer = page(url);
            await route.fulfill({ status: answer.status, headers: { ...answer.headers }, body: answer.body ?? '' });
            return;
        }

        await this.reject(route, `${method} ${url.href}`);
    }

    /** What {@link restMatching} answers `method path` with. */
    private findRestPattern(method: string, path: string) {
        for (const { method: patternMethod, pattern, handler } of this.restPatterns) {
            const match = patternMethod === method ? pattern.exec(path) : null;
            if (match) {
                return (request: GitHubRestRequest) => handler(request, match);
            }
        }

        return undefined;
    }

    private async handleGraphQL(route: Route) {
        const request = route.request();
        const body = parseJson(request.postData());
        const name = readOperationName(readQuery(body));
        const document = name === undefined ? undefined : this.documents.get(name);
        if (document) {
            const answer = await document({ variables: readVariables(body), token: readToken(request) });
            await route.fulfill(this.apiAnswer(200, answer, 'graphql', this.rateLimit));
            return;
        }

        const operation = name === undefined ? undefined : this.findOperation(name);
        if (!operation) {
            await this.reject(route, `${describe(request)} — operation ${name ?? '(no name)'}`);
            return;
        }

        const variables = readVariables(body);
        this.answeredGraphQL.push({ name: operation.name, variables });
        const handler = operation.handler;
        const answer = await handler({ variables, token: readToken(request) });
        await route.fulfill(
            answer instanceof GitHubHttpError
                ? this.apiAnswer(answer.status, { message: answer.message }, 'graphql', this.rateLimit)
                : this.apiAnswer(200, toGraphQLBody(answer), 'graphql', this.rateLimit),
        );
    }

    /** The handler registered for the operation named `name` in a document, with the name as the SDK types it. */
    private findOperation(name: string) {
        for (const [known, handler] of this.operations) {
            if (known === name) {
                return { name: known, handler };
            }
        }

        return undefined;
    }

    private async handleSearch(route: Route, url: URL) {
        const hits = await this.searchIssues(url.searchParams.get('q') ?? '');
        if (!hits) {
            await this.reject(route, `GET ${url.href}`);
            return;
        }

        if (hits instanceof GitHubHttpError) {
            await route.fulfill(this.apiAnswer(hits.status, { message: hits.message }, 'search', this.searchRateLimit));
            return;
        }

        const items = hits.map(hit => ({
            node_id: hit.nodeId,
            updated_at: hit.updatedAt,
            number: hit.number,
            repository_url: `https://api.github.com/repos/${hit.repository}`,
            ...(hit.isPullRequest ? { pull_request: {} } : {}),
        }));
        await route.fulfill(
            this.apiAnswer(
                200,
                { total_count: items.length, incomplete_results: false, items },
                'search',
                this.searchRateLimit,
            ),
        );
    }

    private async handleAttachment(route: Route) {
        const request = route.request();
        const handler = this.attachmentHandler;
        if (!handler) {
            await this.reject(route, describe(request));
            return;
        }

        const upload = readAttachmentUpload(request);
        if (typeof upload === 'string') {
            this.unrouted.push(`${describe(request)} — ${upload}`);
            await route.fulfill({ status: 400, json: { message: upload } });
            return;
        }

        const answer = await handler(upload);
        await route.fulfill(
            answer instanceof GitHubHttpError
                ? { status: answer.status, json: { message: answer.message } }
                : { status: 201, json: { url: answer } },
        );
    }

    private async handleRevocation(route: Route) {
        const request = route.request();
        const body: unknown = parseJson(request.postData());
        if (request.method() !== 'POST' || typeof body !== 'object' || body === null || !('token' in body)) {
            await this.reject(route, describe(request));
            return;
        }

        this.revoked.push(String(body.token));
        this.revocations.push(body);
        await route.fulfill({ status: 204 });
    }

    private async handleRefresh(route: Route) {
        const request = route.request();
        const body = parseJson(request.postData());
        if (request.method() !== 'POST' || !isPlainObject(body) || typeof body.refreshToken !== 'string') {
            await this.reject(route, describe(request));
            return;
        }

        const refreshToken = body.refreshToken;
        const answer = this.refreshAnswers.get(refreshToken);
        if (answer) {
            this.refreshes.push(body);
            this.refreshAnswers.delete(refreshToken);
            await route.fulfill({ status: 200, json: toTokenExchangeBody(answer) });
            return;
        }

        await this.reject(route, `${describe(request)} — refresh token ${refreshToken}`);
    }

    /** Answers a token exchange from {@link tokenExchange}, recording its body in `bodies`. */
    private async handleTokenExchange(route: Route, bodies: object[]) {
        const request = route.request();
        const answer = this.tokenExchangeAnswer;
        const body: unknown = parseJson(request.postData());
        if (request.method() !== 'POST' || !answer || typeof body !== 'object' || body === null) {
            await this.reject(route, describe(request));
            return;
        }

        bodies.push(body);
        await route.fulfill(
            answer instanceof GitHubHttpError
                ? { status: answer.status, json: { error: answer.message } }
                : { status: 200, json: toTokenExchangeBody(answer) },
        );
    }

    private async handleDeviceCode(route: Route) {
        const request = route.request();
        const answer = this.deviceCodeAnswer;
        const body = parseJson(request.postData());
        if (request.method() !== 'POST' || !answer || !isPlainObject(body)) {
            await this.reject(route, describe(request));
            return;
        }

        this.deviceCodeRequests.push(body);
        await route.fulfill(toDeviceAnswer(answer));
    }

    private async handleDevicePoll(route: Route) {
        const request = route.request();
        const answer = this.devicePollAnswer;
        const body = parseJson(request.postData());
        if (request.method() !== 'POST' || !answer || !isPlainObject(body)) {
            await this.reject(route, describe(request));
            return;
        }

        this.devicePollRequests.push(body);
        if (answer === 'pending') {
            await route.fulfill({ status: 200, json: { status: 'pending' } satisfies OAuthDevicePending });
            return;
        }

        await route.fulfill(
            toDeviceAnswer(answer instanceof GitHubDeviceFailure ? answer : toTokenExchangeBody(answer)),
        );
    }

    /** An answer of GitHub's API: the JSON, the bucket's allowance, and the CORS headers a page needs to read both. */
    private apiAnswer(status: number, json: unknown, resource: string, rateLimit: GitHubMockRateLimit) {
        return {
            status,
            json,
            headers: {
                'access-control-allow-origin': '*',
                'access-control-expose-headers': EXPOSED_HEADERS,
                'x-ratelimit-resource': resource,
                'x-ratelimit-limit': String(rateLimit.limit),
                'x-ratelimit-remaining': String(rateLimit.remaining),
                'x-ratelimit-reset': String(Math.floor(rateLimit.resetAt.getTime() / 1000)),
            },
        };
    }

    private async reject(route: Route, description: string) {
        this.unrouted.push(description);
        await route.abort('blockedbyclient');
    }
}

/** The Worker's answer to a token exchange or refresh (`OAuthTokenExchangeResult`), every field there. */
function toTokenExchangeBody(answer: GitHubTokenExchange): OAuthTokenExchangeResult {
    return {
        accessToken: answer.accessToken,
        refreshToken: answer.refreshToken ?? null,
        expiresIn: answer.expiresIn ?? null,
        scopes: [...answer.scopes],
    };
}

/** The Worker's answer to a Device Flow request: `200` with `body`, or `400` with a refusal's error code. */
function toDeviceAnswer(answer: object) {
    return answer instanceof GitHubDeviceFailure
        ? { status: 400, json: { error: answer.error } }
        : { status: 200, json: answer };
}

/** The body GitHub answers an operation with: `{ data }`, and `errors` only when there are some. */
function toGraphQLBody(answer: unknown): GitHubGraphQLBody {
    return answer instanceof GitHubPartialAnswer ? answer.toBody() : { data: answer };
}

function isGitHubHost(hostname: string) {
    return GITHUB_HOSTS.some(host => hostname === host || hostname.endsWith(`.${host}`));
}

/** The GraphQL document of a request's body; empty without one. */
function readQuery(body: unknown) {
    return isPlainObject(body) && typeof body.query === 'string' ? body.query : '';
}

/** The operation's name from its document: `query Viewer { … }` → `Viewer`. */
function readOperationName(query: string) {
    return /\b(?:query|mutation|subscription)\s+(\w+)/.exec(query)?.[1];
}

function readToken(request: Request) {
    const authorization = request.headers().authorization;
    return authorization?.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : null;
}

/** The upload a request to `POST /api/attachments` makes, or what is wrong with it. */
function readAttachmentUpload(request: Request): GitHubAttachmentUpload | string {
    if (request.method() !== 'POST') {
        return 'not a POST';
    }

    const authorization = request.headers().authorization;
    if (!authorization?.startsWith('token ')) {
        return `authorization is not "token <t>": ${authorization}`;
    }

    const query = new URL(request.url()).searchParams;
    const repositoryId = Number(query.get('repository_id'));
    if (!Number.isInteger(repositoryId) || repositoryId <= 0) {
        return `repository_id is not a repository's databaseId: ${query.get('repository_id')}`;
    }

    const name = query.get('name');
    const contentType = query.get('content_type');
    const body = request.postDataBuffer();
    if (!name || !contentType || !body || body.length === 0) {
        return 'no name, content type or body';
    }

    return { token: authorization.slice('token '.length), repositoryId, name, contentType, body };
}

function describe(request: Request) {
    return `${request.method()} ${request.url()}`;
}

function parseJson(text: string | null): unknown {
    if (text === null) {
        return undefined;
    }

    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}

/** No such repository, as GitHub answers it. */
function answerNoRepository(): GitHubRestAnswer {
    return { status: 404, json: { message: 'Not Found' } };
}

function readVariables(body: unknown) {
    return isPlainObject(body) && isPlainObject(body.variables) ? body.variables : {};
}
