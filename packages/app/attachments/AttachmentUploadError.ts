/**
 * Why an upload failed:
 * - `refused`: GitHub would not take the file (its message says why, when it gave one), or the repository has no id
 *   to upload it to;
 * - `offline`: GitHub could not be reached;
 * - `denied`: GitHub refused the signed-in user for want of access (401, 403, 404): no write access to the repository,
 *   or the token is no longer valid;
 * - `tooLarge`: the file is larger than the way to GitHub takes (413);
 * - `aborted`: the upload was cancelled.
 */
export type AttachmentUploadFailure = 'refused' | 'offline' | 'denied' | 'tooLarge' | 'aborted';

/** Thrown by `UploadAttachmentCommand` when a file is not uploaded, saying why. */
export class AttachmentUploadError extends Error {
    readonly reason: AttachmentUploadFailure;
    /** GitHub's own words for a `refused` upload, to show the user; none when it gave none. */
    readonly githubMessage: string | undefined;

    constructor(reason: AttachmentUploadFailure, githubMessage?: string) {
        super(`Attachment upload failed: ${reason}${githubMessage === undefined ? '' : ` (${githubMessage})`}`);
        this.name = 'AttachmentUploadError';
        this.reason = reason;
        this.githubMessage = githubMessage;
    }
}
