import { GITHUB_UPLOADS_URL } from '@githq/github/attachments.js';

import { authError, methodNotAllowed } from './githubOAuth.js';

/** The form of GitHub's user attachments' auth: `token <t>`; GitHub answers a `Bearer` one with a 404. */
const AUTHORIZATION_PATTERN = /^token \S+$/;

/**
 * `POST /api/attachments?name=…&content_type=…&repository_id=…` with the file's raw bytes and `Authorization: token <t>`:
 * the web app's way to GitHub's user attachments ({@link GITHUB_UPLOADS_URL}), which answer no CORS. The Worker passes
 * the request through and GitHub's answer back, status and body as they are; it checks only what keeps a malformed
 * request from reaching GitHub, and leaves the file's type and name to GitHub, which refuses one it does not accept
 * with a 422. The body is streamed, never read into memory (Cloudflare caps it at 100 MB before the Worker runs).
 *
 * The token travels in the header only, and neither it nor the file reaches a log or an answer of the Worker's own.
 * The web app calls it on its own origin; the desktop app uploads from Rust and never calls it.
 */
export async function forwardAttachment(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
        return methodNotAllowed('POST');
    }

    const authorization = request.headers.get('authorization');
    if (authorization == null || !AUTHORIZATION_PATTERN.test(authorization)) {
        return authError(401, { error: 'unauthorized', description: 'Send Authorization: token <token>' });
    }

    const { searchParams } = new URL(request.url);
    const name = searchParams.get('name');
    const contentType = searchParams.get('content_type');
    const repositoryId = searchParams.get('repository_id');
    if (!name || !contentType || repositoryId == null || !/^\d+$/.test(repositoryId)) {
        return authError(400, {
            error: 'invalid_request',
            description: 'name, content_type and a numeric repository_id are required',
        });
    }

    // GitHub refuses a body of unknown length with "Bad Content-Length".
    const contentLength = request.headers.get('content-length');
    if (contentLength == null || !/^\d+$/.test(contentLength)) {
        return authError(411, { error: 'length_required', description: 'Send Content-Length' });
    }

    const query = new URLSearchParams({ name, content_type: contentType, repository_id: repositoryId });
    let response: Response;
    try {
        response = await fetch(`${GITHUB_UPLOADS_URL}?${query.toString()}`, {
            method: 'POST',
            headers: {
                accept: 'application/json',
                authorization,
                'content-length': contentLength,
                'content-type': request.headers.get('content-type') ?? 'application/octet-stream',
                'user-agent': 'githq',
            },
            body: request.body,
        });
    } catch {
        // The error itself is not logged: nothing guarantees its message leaves out the request's headers.
        console.error('GitHub attachment upload unreachable');
        return authError(502, { error: 'github_unreachable' });
    }

    const headers = new Headers({ 'cache-control': 'no-store' });
    const answerType = response.headers.get('content-type');
    if (answerType != null) {
        headers.set('content-type', answerType);
    }
    return new Response(response.body, { status: response.status, headers });
}
