/**
 * Why an upload failed:
 * - `refused`: GitHub would not take the file (its message says why, when it gave one), or the repository has no id
 *   to upload it to;
 * - `offline`: GitHub could not be reached;
 * - `noAccess`: the signed-in user may not upload to the repository (401, 403, 404);
 * - `tooLarge`: the file is larger than the way to GitHub takes (413);
 * - `aborted`: the upload was cancelled.
 */
export type AttachmentUploadFailure = 'refused' | 'offline' | 'noAccess' | 'tooLarge' | 'aborted';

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
