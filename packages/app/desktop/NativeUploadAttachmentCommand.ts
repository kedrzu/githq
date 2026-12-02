import { readAttachmentAnswer } from '@githq/github/attachments.js';
import { defineCommand } from '@nzyme/ioc/Command.js';
import { Logger } from '@nzyme/logging/Logger.js';
import { assert } from '@nzyme/utils/assert.js';

import { AttachmentUploadError } from '@/attachments/AttachmentUploadError.js';
import { readRepositoryDatabaseId } from '@/attachments/readRepositoryDatabaseId.js';
import { AccountSession } from '@/auth/AccountSession.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';
import type { UploadAttachmentCommandShape } from '@/services/UploadAttachmentCommand.js';
import { toAttachmentUploadError } from '@/services/UploadAttachmentCommand.js';

import { NativeBridge } from './NativeBridge.js';

/**
 * The desktop app's `UploadAttachmentCommand`: the native `upload_attachment`, which sends the file to GitHub from
 * Rust — the window cannot, GitHub sending no CORS — and never through githq.dev. Cancelled, it stops the native
 * upload and rejects at once. GitHub's answer and the failures are read as on the web.
 */
export const NativeUploadAttachmentCommand = defineCommand({
    name: 'NativeUploadAttachmentCommand',
    deps: { bridge: NativeBridge, session: AccountSession, repositories: RepositoryStore, logger: Logger },
    setup({ bridge, session, repositories, logger }): UploadAttachmentCommandShape {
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
                const bytes = new Uint8Array(await params.file.arrayBuffer());
                signal.throwIfAborted();

                const id = crypto.randomUUID();
                const upload = bridge.uploadAttachment({
                    id,
                    name: params.name,
                    contentType: params.contentType,
                    repositoryId,
                    token,
                    bytes,
                });
                const answer = await untilAborted(upload, signal, () => {
                    bridge.cancelAttachment(id).catch((error: unknown) => {
                        logger.warn('Could not cancel an attachment upload', { error });
                    });
                });
                return readAttachmentAnswer(answer);
            } catch (error) {
                throw toAttachmentUploadError(readNativeFailure(error), signal);
            }
        };
    },
});

/**
 * `upload`'s outcome, or a rejection as soon as `signal` aborts, after `cancel` — the native side may take its time to
 * stop, or have not yet started when the user cancels.
 */
function untilAborted<T>(upload: Promise<T>, signal: AbortSignal, cancel: () => void): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        signal.addEventListener('abort', abort, { once: true });
        upload
            .finally(() => signal.removeEventListener('abort', abort))
            .then(resolve)
            .catch(reject);

        function abort() {
            cancel();
            reject(new AttachmentUploadError('aborted'));
        }
    });
}

/**
 * What `upload_attachment` rejected with — a bare code — as an upload error; anything thrown on the way there is left
 * as it is.
 */
function readNativeFailure(error: unknown): unknown {
    if (typeof error !== 'string') {
        return error;
    }

    switch (error) {
        case 'offline':
        case 'aborted':
            return new AttachmentUploadError(error);
        default:
            return new AttachmentUploadError('refused');
    }
}
