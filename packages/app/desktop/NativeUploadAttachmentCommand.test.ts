/// <reference types="bun" />
// IndexedDB for bun; a browser has its own. Every test uses its own login, so their databases never meet.
import 'fake-indexeddb/auto';

import { expect, test } from 'bun:test';

import type { AttachmentAnswer } from '@githq/github/attachments.js';
import type { RepositoryMetadataQuery } from '@githq/github/generated.gen.js';
import { assert } from '@nzyme/utils/assert.js';
import { createPromise } from '@nzyme/utils/createPromise.js';

import type { AttachmentUploadFailure } from '@/attachments/AttachmentUploadError.js';
import { AttachmentUploadError } from '@/attachments/AttachmentUploadError.js';
import { RepositoryPersistence } from '@/repos/RepositoryPersistence.js';
import { UploadAttachmentCommand } from '@/services/UploadAttachmentCommand.js';
import type { UploadAttachmentCommandParams } from '@/services/UploadAttachmentCommand.js';
import { createIndexedDbPersistence } from '@/store/IndexedDbPersistence.js';
import { ItemPersistence } from '@/store/ItemPersistence.js';
import { ItemStore } from '@/store/ItemStore.js';
import type { TestGraphQLRequest, TestGraphQLAnswer } from '@/testing/createTestSession.js';
import { createTestSession } from '@/testing/createTestSession.js';
import { uniqueLogin } from '@/testing/uniqueLogin.js';

import { NativeBridge } from './NativeBridge.js';
import type { NativeBridgeShape, UploadAttachmentParams } from './NativeBridge.js';
import { NativeUploadAttachmentCommand } from './NativeUploadAttachmentCommand.js';

const ASSET_URL = 'https://github.com/user-attachments/assets/0b1c2d3e';
const CREATED: AttachmentAnswer = { status: 201, text: JSON.stringify({ url: ASSET_URL }) };
/** What macOS names a screenshot: a narrow no-break space (U+202F) before the "PM". */
const SCREENSHOT = 'Zrzut ekranu 2026-12-01 o 10.41.07 PM.png';

test("the file's bytes go to the native side with the token and the repository's id, never to githq.dev", async () => {
    const login = uniqueLogin();
    const { upload, uploads, workerRequests } = setup(login, () => Promise.resolve(CREATED));

    expect(await upload(params({ name: SCREENSHOT }))).toBe(ASSET_URL);

    expect(uploads).toHaveLength(1);
    const [sent] = uploads;
    assert(sent);
    const { id, ...rest } = sent;
    expect(rest).toEqual({
        name: SCREENSHOT,
        contentType: 'image/png',
        repositoryId: 1_296_269,
        token: `gho_${login}`,
        bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
    });
    // A fresh id for each upload, which a cancel names.
    expect(id).toMatch(/^[0-9a-f-]{36}$/u);
    expect(workerRequests).toEqual([]);
});

test("GitHub's answer and the native side's failures say why the file was not uploaded, as on the web", async () => {
    const cases: [AttachmentAnswer | string, AttachmentUploadError][] = [
        [{ status: 401, text: '{"message":"Bad credentials"}' }, failure('denied')],
        [{ status: 404, text: '{"message":"Not Found"}' }, failure('denied')],
        [{ status: 413, text: '<html>413</html>' }, failure('tooLarge')],
        [{ status: 422, text: '{"message":"Bad content type"}' }, failure('refused', 'Bad content type')],
        [{ status: 200, text: '{}' }, failure('refused')],
        ['offline', failure('offline')],
        ['aborted', failure('aborted')],
        ['invalid', failure('refused')],
        ['failed', failure('refused')],
    ];

    for (const [reply, expected] of cases) {
        const { upload } = setup(uniqueLogin(), () =>
            typeof reply === 'string' ? rejectWith(reply) : Promise.resolve(reply),
        );

        const rejection = upload(params());

        await expect(rejection).rejects.toMatchObject({
            reason: expected.reason,
            githubMessage: expected.githubMessage,
        });
    }
});

test('a cancelled upload stops the native one and rejects as aborted at once', async () => {
    const native = createPromise<AttachmentAnswer>();
    const { upload, uploads, cancelled } = setup(uniqueLogin(), () => native.promise);
    const controller = new AbortController();

    const rejection = upload(params({ signal: controller.signal }));
    while (uploads.length === 0) {
        await Bun.sleep(0);
    }
    controller.abort();

    await expect(rejection).rejects.toMatchObject(failure('aborted'));
    const [sent] = uploads;
    assert(sent);
    expect(cancelled).toEqual([sent.id]);
    // What the native side answers after that changes nothing.
    native.resolve(CREATED);
});

function setup(login: string, answerUpload: (params: UploadAttachmentParams) => Promise<AttachmentAnswer>) {
    const workerRequests: string[] = [];
    const session = createTestSession({
        login,
        answer,
        answerWorker: path => {
            workerRequests.push(path);
            return undefined;
        },
    });
    const persistence = createIndexedDbPersistence();
    session.container.set(ItemPersistence, persistence);
    session.container.set(RepositoryPersistence, persistence);

    const uploads: UploadAttachmentParams[] = [];
    const cancelled: string[] = [];
    session.container.set(
        NativeBridge,
        createBridge({
            uploadAttachment: uploadParams => {
                uploads.push(uploadParams);
                return answerUpload(uploadParams);
            },
            cancelAttachment: id => {
                cancelled.push(id);
                return Promise.resolve();
            },
        }),
    );
    // As `installNative` swaps it.
    session.container.set(UploadAttachmentCommand, uploadParams =>
        session.container.resolve(NativeUploadAttachmentCommand)(uploadParams),
    );

    // Opens the copy the metadata is kept in.
    session.container.resolve(ItemStore);
    return {
        uploads,
        cancelled,
        workerRequests,
        upload: session.container.resolve(UploadAttachmentCommand),
    };
}

/** The native side with only the attachment commands answering. */
function createBridge(
    attachments: Pick<NativeBridgeShape, 'uploadAttachment' | 'cancelAttachment'>,
): NativeBridgeShape {
    const notExpected = () => Promise.reject(new Error('Not expected'));
    return {
        ...attachments,
        loadToken: notExpected,
        saveToken: notExpected,
        deleteToken: notExpected,
        openExternal: notExpected,
        startDeviceSignIn: notExpected,
        finishDeviceSignIn: notExpected,
        startLoopbackSignIn: notExpected,
        finishLoopbackSignIn: notExpected,
        cancelLoopbackSignIn: notExpected,
        readJobLog: notExpected,
        onUpdateState: notExpected,
        checkForUpdate: notExpected,
        setUpdateStream: notExpected,
        updateStatus: notExpected,
        restartToUpdate: notExpected,
        onWindowResized: notExpected,
        isFullscreen: notExpected,
        onScrollPhase: notExpected,
        takeOpenedLink: notExpected,
        onLinkOpened: notExpected,
        onCloseWindowPressed: notExpected,
        startAuthSession: notExpected,
    };
}

/** A promise rejected as the native side rejects: with the bare error code. */
function rejectWith(code: string): Promise<AttachmentAnswer> {
    const rejected = createPromise<AttachmentAnswer>();
    rejected.reject(code);
    return rejected.promise;
}

function params(overrides: Partial<UploadAttachmentCommandParams> = {}): UploadAttachmentCommandParams {
    return {
        repository: 'acme/web',
        file: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])]),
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

    const data: RepositoryMetadataQuery = {
        repository: {
            id: 'R_web',
            databaseId: 1_296_269,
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
