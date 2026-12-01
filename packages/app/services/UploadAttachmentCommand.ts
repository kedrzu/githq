import { ATTACHMENTS_PATH, uploadAttachment } from '@githq/github/attachments.js';
import { GitHubApiError } from '@githq/github/GitHubApiError.js';
import { defineCommand } from '@nzyme/ioc/Command.js';
import { assert } from '@nzyme/utils/assert.js';

import { AttachmentUploadError } from '@/attachments/AttachmentUploadError.js';
import { readRepositoryDatabaseId } from '@/attachments/readRepositoryDatabaseId.js';
import { AccountSession } from '@/auth/AccountSession.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';

import { Browser } from './Browser.js';

/** What {@link UploadAttachmentCommand} uploads, and where. */
export interface UploadAttachmentCommandParams {
    /** `owner/name` of the repository whose issue or pull request the file is attached to. */
    readonly repository: string;
    readonly file: Blob;
    /** The file's name, as GitHub shows it. */
    readonly name: string;
    /** The file's MIME type, as `checkAttachment` accepted it. */
    readonly contentType: string;
    /** Cancels the upload, which then rejects as `aborted`. */
    readonly signal: AbortSignal;
}

/**
 * Uploads a file to GitHub's user attachments for the signed-in account and returns its URL. Throws
 * {@link AttachmentUploadError} saying why when it is not uploaded; asserts someone is signed in.
 */
export interface UploadAttachmentCommandShape {
    (params: UploadAttachmentCommandParams): Promise<string>;
}

/** {@link UploadAttachmentCommandShape}, through the Worker's pass-through: GitHub sends the browser no CORS for it. */
export const UploadAttachmentCommand = defineCommand({
    name: 'UploadAttachmentCommand',
    deps: { session: AccountSession, repositories: RepositoryStore, browser: Browser },
    setup({ session, repositories, browser }): UploadAttachmentCommandShape {
        return async params => {
            const account = session.current;
            assert(account, 'Uploading an attachment needs a signed-in account');

            const { signal } = params;
            try {
                const repositoryId = await readRepositoryDatabaseId(repositories, params.repository);
                signal.throwIfAborted();
                if (repositoryId == null) {
                    throw new AttachmentUploadError('refused');
                }

                const token = await account.getToken();
                signal.throwIfAborted();
                return await uploadAttachment({
                    fetch: browser.fetch,
                    endpoint: __WORKER_ORIGIN__ + ATTACHMENTS_PATH,
                    token,
                    repositoryId,
                    name: params.name,
                    contentType: params.contentType,
                    body: params.file,
                    signal,
                });
            } catch (error) {
                throw toAttachmentUploadError(error, signal);
            }
        };
    },
});

/**
 * What an attachment upload failed with, as the reason the user is told: whatever an aborted upload rejected with is
 * `aborted`, GitHub's answer says why it refused, and anything else is no answer at all. Shared by the web and the
 * desktop upload, so both tell the same failure the same way.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function toAttachmentUploadError(error: unknown, signal: AbortSignal): AttachmentUploadError {
    // Whatever an aborted upload rejected with, it was cancelled.
    if (signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        return new AttachmentUploadError('aborted');
    }

    if (error instanceof AttachmentUploadError) {
        return error;
    }

    if (!(error instanceof GitHubApiError)) {
        // `fetch` rejects only when the request did not get an answer.
        return new AttachmentUploadError('offline');
    }

    switch (error.status) {
        case 401:
        case 403:
        case 404:
            return new AttachmentUploadError('noAccess');
        case 413:
            return new AttachmentUploadError('tooLarge');
        default:
            return new AttachmentUploadError('refused', error.githubMessage);
    }
}
