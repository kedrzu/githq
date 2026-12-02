// Uploading a file to GitHub's user attachments, the store behind images and videos pasted into an issue or a comment:
// `POST https://uploads.github.com/user-attachments/assets?name&content_type&repository_id` with the raw bytes, answering
// `201 {"url": "https://github.com/user-attachments/assets/<uuid>"}`. GitHub sends no CORS for it, so the web app goes
// through the Worker's pass-through and the desktop app uploads from Rust; both send the same query and headers.

import type { Fetch } from '@nzyme/types/Fetch.js';
import { isPlainObject } from '@nzyme/utils/isPlainObject.js';

import { GitHubApiError } from './GitHubApiError.js';
import { parseJson } from './utils/parseJson.js';

/** The Worker's pass-through to {@link GITHUB_UPLOADS_URL}: the same query, headers and body, answered as GitHub answers. */
export const ATTACHMENTS_PATH = '/api/attachments';

/** GitHub's endpoint for user attachments. */
export const GITHUB_UPLOADS_URL = 'https://uploads.github.com/user-attachments/assets';

export interface UploadAttachmentParams {
    readonly fetch: Fetch;
    /** {@link GITHUB_UPLOADS_URL}, or a pass-through answering like it. */
    readonly endpoint: string;
    /** The user's OAuth token. */
    readonly token: string;
    /** The repository's numeric REST id (`databaseId`), which decides who may see the attachment. */
    readonly repositoryId: number;
    /** The file's name, as GitHub shows it. */
    readonly name: string;
    /** The file's MIME type; GitHub refuses one it does not accept with a 422. */
    readonly contentType: string;
    /** The file's bytes, sent as they are. */
    readonly body: Blob;
    readonly signal?: AbortSignal;
}

/**
 * Uploads a file to GitHub's user attachments and returns its URL. The token goes as `token <t>`: GitHub answers a
 * `Bearer` one with a 404 there. Throws {@link GitHubApiError} with GitHub's status and message on any other answer
 * than a 201 with a URL.
 */
export async function uploadAttachment(params: UploadAttachmentParams): Promise<string> {
    const query = new URLSearchParams({
        name: params.name,
        content_type: params.contentType,
        repository_id: String(params.repositoryId),
    });

    const response = await params.fetch(`${params.endpoint}?${query.toString()}`, {
        method: 'POST',
        headers: {
            Authorization: `token ${params.token}`,
            'Content-Type': 'application/octet-stream',
            Accept: 'application/json',
        },
        body: params.body,
        signal: params.signal,
    });

    return readAttachmentAnswer({ status: response.status, text: await response.text() });
}

/** GitHub's answer to an attachment upload, as it came: its status and its body's text. */
export interface AttachmentAnswer {
    readonly status: number;
    readonly text: string;
}

/**
 * The URL GitHub's answer to an attachment upload gives, wherever the request was sent from. Throws
 * {@link GitHubApiError} with GitHub's status and message on any other answer than a 201 with a URL.
 */
export function readAttachmentAnswer(answer: AttachmentAnswer): string {
    // Not necessarily JSON: a refusal on the way (Cloudflare's 413) is HTML.
    const payload = parseJson(answer.text);

    if (answer.status === 201 && isPlainObject(payload) && typeof payload.url === 'string') {
        return payload.url;
    }

    const githubMessage = isPlainObject(payload) && typeof payload.message === 'string' ? payload.message : undefined;
    throw new GitHubApiError({
        status: answer.status,
        message: `GitHub attachment upload failed: ${answer.status}${githubMessage === undefined ? '' : ` ${githubMessage}`}`,
        githubMessage,
        body: payload,
    });
}
