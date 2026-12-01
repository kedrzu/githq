/// <reference types="bun" />
// IndexedDB for bun; a browser has its own. Every test uses its own login, so their databases never meet.
import 'fake-indexeddb/auto';

import { expect, test } from 'bun:test';

import { ATTACHMENTS_PATH } from '@githq/github/attachments.js';
import type { RepositoryMetadataQuery } from '@githq/github/generated.gen.js';
import { assert } from '@nzyme/utils/assert.js';
import { createPromise } from '@nzyme/utils/createPromise.js';

import type { AttachmentUploadFailure } from '@/attachments/AttachmentUploadError.js';
import { AttachmentUploadError } from '@/attachments/AttachmentUploadError.js';
import { RepositoryPersistence } from '@/repos/RepositoryPersistence.js';
import { RepositoryStore } from '@/repos/RepositoryStore.js';
import { createIndexedDbPersistence } from '@/store/IndexedDbPersistence.js';
import { ItemPersistence } from '@/store/ItemPersistence.js';
import { ItemStore } from '@/store/ItemStore.js';
import type { TestGraphQLRequest, TestGraphQLAnswer } from '@/testing/createTestSession.js';
import { createTestSession } from '@/testing/createTestSession.js';
import { uniqueLogin } from '@/testing/uniqueLogin.js';

import type { BrowserShape } from './Browser.js';
import { Browser } from './Browser.js';
import type { UploadAttachmentCommandParams } from './UploadAttachmentCommand.js';
import { UploadAttachmentCommand } from './UploadAttachmentCommand.js';

const ASSET_URL = 'https://github.com/user-attachments/assets/0b1c2d3e';

test('the file goes through the Worker to the repository it is attached in, with the token', async () => {
    const login = uniqueLogin();
    const { upload, uploads } = setup(login, () => Response.json({ url: ASSET_URL }, { status: 201 }));

    expect(await upload(params())).toBe(ASSET_URL);

    expect(uploads).toHaveLength(1);
    const [sent] = uploads;
    assert(sent);
    const url = new URL(sent.url, 'https://githq.test');
    expect(url.pathname).toBe(ATTACHMENTS_PATH);
    expect(Object.fromEntries(url.searchParams)).toEqual({
        name: 'shot.png',
        content_type: 'image/png',
        repository_id: '1296269',
    });
    expect(sent.authorization).toBe(`token gho_${login}`);
});

test('metadata kept from before the REST id was read is read again for it', async () => {
    const login = uniqueLogin();
    const before = setup(login, () => Response.json({ url: ASSET_URL }, { status: 201 }));
    const read = await before.repositories.ensure('acme/web');
    assert(read);
    const { databaseId: _, ...old } = read;
    await before.session.clock.advance(0);
    await before.persistence.saveRepository(login, old);

    const after = setup(login, () => Response.json({ url: ASSET_URL }, { status: 201 }));
    expect(await after.upload(params())).toBe(ASSET_URL);

    expect(after.operations()).toEqual(['RepositoryMetadata']);
    expect(new URL(after.uploads[0]?.url ?? '', 'https://githq.test').searchParams.get('repository_id')).toBe(
        '1296269',
    );
});

test('a repository GitHub does not show the user is refused without uploading', async () => {
    const { upload, uploads } = setup(uniqueLogin(), () => Response.json({ url: ASSET_URL }, { status: 201 }));

    const rejection = upload(params({ repository: 'acme/hidden' }));

    await expect(rejection).rejects.toMatchObject(failure('refused'));
    expect(uploads).toEqual([]);
});

test("GitHub's answer says why the file was not uploaded", async () => {
    const cases: [Response | Error, AttachmentUploadError][] = [
        [Response.json({ message: 'Bad credentials' }, { status: 401 }), failure('noAccess')],
        [Response.json({ message: 'Forbidden' }, { status: 403 }), failure('noAccess')],
        [Response.json({ message: 'Not Found' }, { status: 404 }), failure('noAccess')],
        [new Response('<html>413 Request Entity Too Large</html>', { status: 413 }), failure('tooLarge')],
        [
            Response.json({ message: 'Video files must be smaller than 10MB.' }, { status: 422 }),
            failure('refused', 'Video files must be smaller than 10MB.'),
        ],
        [new Response('<html>Bad gateway</html>', { status: 502 }), failure('refused')],
        [new TypeError('Failed to fetch'), failure('offline')],
    ];

    for (const [reply, expected] of cases) {
        const { upload } = setup(uniqueLogin(), () => {
            if (reply instanceof Error) {
                throw reply;
            }
            return reply;
        });

        const rejection = upload(params());

        await expect(rejection).rejects.toMatchObject({
            reason: expected.reason,
            githubMessage: expected.githubMessage,
        });
    }
});

test('a cancelled upload rejects as aborted', async () => {
    const { upload } = setup(uniqueLogin(), signal => {
        const aborted = createPromise<Response>();
        signal?.addEventListener('abort', () => aborted.reject(new DOMException('Aborted', 'AbortError')));
        return aborted.promise;
    });
    const controller = new AbortController();

    const rejection = upload(params({ signal: controller.signal }));
    await Bun.sleep(0);
    controller.abort();

    await expect(rejection).rejects.toMatchObject(failure('aborted'));
});

test('an upload cancelled while the repository is read rejects as aborted, not as anything that followed', async () => {
    const { upload, uploads, session } = setup(uniqueLogin(), () => Response.json({ url: ASSET_URL }, { status: 201 }));
    const held = createPromise();
    session.github.hold = held.promise;
    const controller = new AbortController();

    const rejection = upload(params({ repository: 'acme/hidden', signal: controller.signal }));
    controller.abort();
    held.resolve();

    await expect(rejection).rejects.toMatchObject(failure('aborted'));
    expect(uploads).toEqual([]);
});

/** A request that reached the Worker's pass-through. */
interface SentUpload {
    readonly url: string;
    readonly authorization: string | null;
}

function setup(login: string, answerUpload: (signal: AbortSignal | undefined) => Promise<Response> | Response) {
    const session = createTestSession({ login, answer });
    const persistence = createIndexedDbPersistence();
    session.container.set(ItemPersistence, persistence);
    session.container.set(RepositoryPersistence, persistence);

    const uploads: SentUpload[] = [];
    const browser = session.container.resolve(Browser);
    const withUploads: BrowserShape = {
        ...browser,
        fetch: async (input, init) => {
            const url = input instanceof Request ? input.url : String(input);
            if (!url.startsWith(ATTACHMENTS_PATH)) {
                return await browser.fetch(input, init);
            }

            uploads.push({ url, authorization: new Headers(init?.headers).get('Authorization') });
            return await answerUpload(init?.signal ?? undefined);
        },
    };
    session.container.set(Browser, withUploads);

    // Opens the copy the metadata is kept in.
    session.container.resolve(ItemStore);
    return {
        session,
        persistence,
        uploads,
        repositories: session.container.resolve(RepositoryStore),
        upload: session.container.resolve(UploadAttachmentCommand),
        /** The operations asked of GitHub, besides the stored user's check. */
        operations: () => session.operations().filter(operation => operation !== 'Viewer'),
    };
}

function params(overrides: Partial<UploadAttachmentCommandParams> = {}): UploadAttachmentCommandParams {
    return {
        repository: 'acme/web',
        file: new Blob(['png']),
        name: 'shot.png',
        contentType: 'image/png',
        signal: new AbortController().signal,
        ...overrides,
    };
}

function failure(reason: AttachmentUploadFailure, githubMessage?: string) {
    return new AttachmentUploadError(reason, githubMessage);
}

function answer(request: TestGraphQLRequest): TestGraphQLAnswer | undefined {
    if (request.operation !== 'RepositoryMetadata') {
        return undefined;
    }

    if (request.variables.name === 'hidden') {
        const data: RepositoryMetadataQuery = { repository: null };
        return { data };
    }

    const data: RepositoryMetadataQuery = {
        repository: {
            id: 'R_web',
            databaseId: 1296269,
            nameWithOwner: 'acme/web',
            viewerPermission: 'WRITE',
            isArchived: false,
            hasIssuesEnabled: true,
            mergeCommitAllowed: true,
            squashMergeAllowed: true,
            rebaseMergeAllowed: true,
            viewerDefaultMergeMethod: 'MERGE',
            autoMergeAllowed: false,
            deleteBranchOnMerge: false,
            viewerDefaultCommitEmail: null,
            viewerPossibleCommitEmails: [],
            labels: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
            milestones: { totalCount: 0, nodes: [] },
            assignableUsers: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
            issueTypes: { nodes: [] },
        },
    };
    return { data };
}
