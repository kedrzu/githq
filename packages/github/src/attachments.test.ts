import type { Fetch } from '@nzyme/types/Fetch.js';
import { assert } from '@nzyme/utils/assert.js';
import { expect, test } from 'bun:test';

import type { UploadAttachmentParams } from './attachments.js';
import { GITHUB_UPLOADS_URL, uploadAttachment } from './attachments.js';
import { GitHubApiError } from './GitHubApiError.js';

const ASSET_URL = 'https://github.com/user-attachments/assets/0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0';

test('the raw file goes to GitHub with the query it names it by and the token as `token`, only in Authorization', async () => {
    const file = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });
    const github = answering(Response.json({ url: ASSET_URL }, { status: 201 }));

    const url = await uploadAttachment(params(github.fetch, { name: 'screen shot&1.png', body: file }));

    expect(url).toBe(ASSET_URL);
    expect(github.requests).toHaveLength(1);
    const [request] = github.requests;
    assert(request);
    const sent = new URL(request.url);
    expect(`${sent.origin}${sent.pathname}`).toBe(GITHUB_UPLOADS_URL);
    expect(Object.fromEntries(sent.searchParams)).toEqual({
        name: 'screen shot&1.png',
        content_type: 'image/png',
        repository_id: '1296269',
    });
    expect(request.method).toBe('POST');
    expect(Object.fromEntries(request.headers)).toEqual({
        authorization: 'token gho_secret',
        'content-type': 'application/octet-stream',
        accept: 'application/json',
    });
    expect(request.url).not.toContain('gho_secret');
    expect(request.body).toBe(file);
});

test("a refusal throws with GitHub's status and message", async () => {
    const github = answering(
        Response.json(
            { message: 'Content type is not allowed', errors: [] },
            { status: 422, statusText: 'Unprocessable' },
        ),
    );

    const upload = uploadAttachment(params(github.fetch, { contentType: 'application/x-msdownload' }));

    await expect(upload).rejects.toBeInstanceOf(GitHubApiError);
    await expect(upload).rejects.toMatchObject({ status: 422, githubMessage: 'Content type is not allowed' });
});

test('a refusal that is not JSON (an HTML 413 on the way) still throws with its status', async () => {
    const github = answering(
        new Response('<html><body>413 Request Entity Too Large</body></html>', {
            status: 413,
            statusText: 'Payload Too Large',
            headers: { 'content-type': 'text/html' },
        }),
    );

    const upload = uploadAttachment(params(github.fetch, {}));

    await expect(upload).rejects.toBeInstanceOf(GitHubApiError);
    await expect(upload).rejects.toMatchObject({ status: 413, githubMessage: undefined, body: undefined });
});

test('a success other than 201 with a URL is not taken for an upload', async () => {
    const github = answering(new Response('', { status: 200 }));

    await expect(uploadAttachment(params(github.fetch, {}))).rejects.toMatchObject({ status: 200 });
});

interface SentRequest {
    readonly url: string;
    readonly method: string | undefined;
    readonly headers: Headers;
    readonly body: RequestInit['body'];
}

function answering(response: Response) {
    const requests: SentRequest[] = [];
    const fetch: Fetch = (input, init) => {
        requests.push({
            url: input instanceof Request ? input.url : input.toString(),
            method: init?.method,
            headers: new Headers(init?.headers),
            body: init?.body,
        });
        return Promise.resolve(response);
    };

    return { fetch, requests };
}

function params(fetch: Fetch, overrides: Partial<UploadAttachmentParams>): UploadAttachmentParams {
    return {
        fetch,
        endpoint: GITHUB_UPLOADS_URL,
        token: 'gho_secret',
        repositoryId: 1296269,
        name: 'screenshot.png',
        contentType: 'image/png',
        body: new Blob(['png']),
        ...overrides,
    };
}
