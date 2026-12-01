import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';
import type { Mock } from 'bun:test';

import { ATTACHMENTS_PATH } from '@githq/github/attachments.js';
import type { OAuthErrorBody } from '@githq/github/oauth.js';

import worker from './worker.js';
import type { WorkerEnv } from './WorkerEnv.js';

// GitHub's user attachments are the system boundary: a stubbed global `fetch`. Every console call and every answer
// the Worker gives is captured, so each test also proves that neither the token nor the file reaches a log or an
// answer.

const ORIGIN = 'https://githq.test';
const TOKEN = 'gho_TheAttachmentToken0123456789';
const FILE = 'the-file-bytes-0123456789';
const QUERY = 'name=screen+shot.png&content_type=image%2Fpng&repository_id=1296269';
const UPLOADED = '{"url":"https://github.com/user-attachments/assets/0d7a8e5b-1c2d-4e3f-9a8b-7c6d5e4f3a2b"}';
const ENV: WorkerEnv = { ASSETS: { fetch: () => Promise.resolve(new Response('asset')) } };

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
    for (const text of [...logged, ...answered]) {
        expect(text).not.toContain(TOKEN);
        expect(text).not.toContain(FILE);
    }
});

test('streams the file to GitHub with the query, the token and a User-Agent, and answers as GitHub does', async () => {
    github.mockResolvedValue(
        new Response(UPLOADED, { status: 201, headers: { 'content-type': 'application/json; charset=utf-8' } }),
    );

    const response = await call(uploadRequest());

    expect(response.status).toBe(201);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(await response.text()).toBe(UPLOADED);
    expect(github).toHaveBeenCalledTimes(1);
    const [url, init] = github.mock.calls[0] ?? [];
    expect(url).toBe(`https://uploads.github.com/user-attachments/assets?${QUERY}`);
    expect(init?.method).toBe('POST');
    expect(Object.fromEntries(new Headers(init?.headers))).toEqual({
        accept: 'application/json',
        authorization: `token ${TOKEN}`,
        'content-length': String(FILE.length),
        'content-type': 'application/octet-stream',
        'user-agent': 'githq',
    });
    // The request's own stream, not a copy read into memory.
    expect(init?.body).toBeInstanceOf(ReadableStream);
    expect(await new Response(init?.body).text()).toBe(FILE);
});

test('forwards the request’s Content-Type, and sends application/octet-stream without one', async () => {
    github.mockResolvedValueOnce(new Response(UPLOADED, { status: 201 }));
    github.mockResolvedValueOnce(new Response(UPLOADED, { status: 201 }));

    await call(uploadRequest({ headers: { 'content-type': 'image/png' } }));
    await call(uploadRequest({ headers: { 'content-type': null } }));

    const sent = github.mock.calls.map(([, init]) => new Headers(init?.headers).get('content-type'));
    expect(sent).toEqual(['image/png', 'application/octet-stream']);
});

test('passes GitHub’s refusal through unchanged', async () => {
    const refusal = '{"message":"Bad Content-Type","documentation_url":"https://docs.github.com"}';
    github.mockResolvedValue(new Response(refusal, { status: 422, headers: { 'content-type': 'application/json' } }));

    const response = await call(uploadRequest());

    expect(response.status).toBe(422);
    expect(await response.text()).toBe(refusal);
});

test('answers 502 when GitHub cannot be reached, without logging the error, which may carry the token', async () => {
    github.mockRejectedValue(new TypeError(`fetch failed: authorization token ${TOKEN}`));

    const response = await call(uploadRequest());

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'github_unreachable' } satisfies OAuthErrorBody);
    expect(logged).toEqual(['GitHub attachment upload unreachable']);
});

test('refuses a malformed request without asking GitHub', async () => {
    const get = new Request(`${ORIGIN}${ATTACHMENTS_PATH}?${QUERY}`, { headers: { authorization: `token ${TOKEN}` } });
    const cases: [Request, number][] = [
        [get, 405],
        [uploadRequest({ headers: { authorization: null } }), 401],
        [uploadRequest({ headers: { authorization: `Bearer ${TOKEN}` } }), 401],
        [uploadRequest({ headers: { authorization: 'token ' } }), 401],
        [uploadRequest({ headers: { authorization: TOKEN } }), 401],
        [uploadRequest({ query: 'name=a.png&content_type=image%2Fpng' }), 400],
        [uploadRequest({ query: 'name=a.png&content_type=image%2Fpng&repository_id=' }), 400],
        [uploadRequest({ query: 'name=a.png&content_type=image%2Fpng&repository_id=12a' }), 400],
        [uploadRequest({ query: 'name=a.png&content_type=image%2Fpng&repository_id=..%2F1' }), 400],
        [uploadRequest({ query: 'content_type=image%2Fpng&repository_id=1' }), 400],
        [uploadRequest({ query: 'name=a.png&repository_id=1' }), 400],
        [uploadRequest({ headers: { 'content-length': null } }), 411],
    ];

    for (const [request, status] of cases) {
        const response = await call(request);

        expect({ url: request.url, status: response.status }).toEqual({ url: request.url, status });
    }
    expect((await call(get)).headers.get('allow')).toBe('POST');
    expect(github).not.toHaveBeenCalled();
});

function captureLog(...args: unknown[]) {
    logged.push(args.map(String).join(' '));
}

interface UploadRequestOptions {
    query?: string;
    /** Headers to set over the defaults; `null` removes one. */
    headers?: Record<string, string | null>;
}

/** An upload as the web app sends it, its body a stream as a request's body is in the Worker. */
function uploadRequest(options: UploadRequestOptions = {}) {
    const headers = new Headers({
        authorization: `token ${TOKEN}`,
        'content-type': 'application/octet-stream',
        'content-length': String(FILE.length),
    });
    for (const [name, value] of Object.entries(options.headers ?? {})) {
        if (value == null) {
            headers.delete(name);
        } else {
            headers.set(name, value);
        }
    }
    const body = new Blob([FILE]).stream();
    return new Request(`${ORIGIN}${ATTACHMENTS_PATH}?${options.query ?? QUERY}`, { method: 'POST', headers, body });
}

/** The Worker's answer, recorded whole (headers and body) for the checks in `afterEach`. */
async function call(request: Request) {
    const response = await worker.fetch(request, ENV);
    const headers = [...response.headers].map(([name, value]) => `${name}: ${value}`).join('\n');
    answered.push(`${headers}\n${await response.clone().text()}`);
    return response;
}
