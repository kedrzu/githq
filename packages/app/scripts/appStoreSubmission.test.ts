import { describe, expect, test } from 'bun:test';
import { generateKeyPairSync, verify } from 'node:crypto';

import type { AppStoreVersion, OpenReviewSubmission, SubmissionPlan } from './appStoreSubmission.js';
import {
    WHATS_NEW_FALLBACK,
    WHATS_NEW_LIMIT,
    createToken,
    describeFailure,
    isFirstRelease,
    parseStableVersion,
    planSubmission,
    planVersion,
    shapeWhatsNew,
} from './appStoreSubmission.js';

function decodePart(part: string | undefined): unknown {
    return JSON.parse(Buffer.from(part ?? '', 'base64url').toString('utf8'));
}

describe('createToken', () => {
    test('is an ES256 JWT for App Store Connect, valid at most 20 minutes, signed with the key', () => {
        const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
        const token = createToken({
            keyId: 'KEY123',
            issuerId: 'issuer-id',
            privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }),
            now: 1_000_000,
        });

        const [header, claims, signature] = token.split('.');
        expect(decodePart(header)).toEqual({ alg: 'ES256', kid: 'KEY123', typ: 'JWT' });
        expect(decodePart(claims)).toEqual({
            iss: 'issuer-id',
            iat: 1_000_000,
            exp: 1_000_900,
            aud: 'appstoreconnect-v1',
        });
        expect(
            verify(
                'sha256',
                Buffer.from(`${header}.${claims}`),
                { key: publicKey, dsaEncoding: 'ieee-p1363' },
                Buffer.from(signature ?? '', 'base64url'),
            ),
        ).toBe(true);
    });
});

describe('parseStableVersion', () => {
    test('takes a stable tag or version', () => {
        expect(parseStableVersion('v0.7.0')).toBe('0.7.0');
        expect(parseStableVersion('1.12.3')).toBe('1.12.3');
    });

    test('refuses a prerelease and anything else', () => {
        expect(parseStableVersion('0.8.0-dev.214')).toBeUndefined();
        expect(parseStableVersion('v0.8.0-beta.1')).toBeUndefined();
        expect(parseStableVersion('development')).toBeUndefined();
        expect(parseStableVersion('0.8')).toBeUndefined();
        expect(parseStableVersion('')).toBeUndefined();
    });
});

describe('planVersion', () => {
    const released: AppStoreVersion = { id: 'r', versionString: '0.6.0', state: 'READY_FOR_DISTRIBUTION' };

    test('creates a version when none is unreleased', () => {
        expect(planVersion([], '0.7.0')).toEqual({ kind: 'create' });
        expect(planVersion([released], '0.7.0')).toEqual({ kind: 'create' });
    });

    test('reuses the version when not yet submitted', () => {
        const versions: AppStoreVersion[] = [released, { id: 'v', versionString: '0.7.0', state: 'READY_FOR_REVIEW' }];
        expect(planVersion(versions, '0.7.0')).toEqual({ kind: 'reuse', id: 'v', rename: false });
    });

    test('renames the placeholder or a rejected earlier version', () => {
        const placeholder: AppStoreVersion = { id: 'p', versionString: '1.0', state: 'PREPARE_FOR_SUBMISSION' };
        expect(planVersion([placeholder], '0.7.0')).toEqual({ kind: 'reuse', id: 'p', rename: true });

        const rejected: AppStoreVersion = { id: 'x', versionString: '0.6.1', state: 'REJECTED' };
        expect(planVersion([released, rejected], '0.7.0')).toEqual({ kind: 'reuse', id: 'x', rename: true });
    });

    test('does nothing for a version Apple already has', () => {
        for (const state of [
            'WAITING_FOR_REVIEW',
            'IN_REVIEW',
            'PENDING_APPLE_RELEASE',
            'READY_FOR_DISTRIBUTION',
        ] as const) {
            expect(planVersion([{ id: 'v', versionString: '0.7.0', state }], '0.7.0')).toEqual({ kind: 'done', state });
        }
    });

    test('never resubmits a version Apple rejected', () => {
        expect(planVersion([{ id: 'v', versionString: '0.7.0', state: 'REJECTED' }], '0.7.0')).toEqual({
            kind: 'rejected',
            state: 'REJECTED',
        });
    });

    test('is blocked while another version is with Apple', () => {
        const waiting: AppStoreVersion = { id: 'w', versionString: '0.6.0', state: 'WAITING_FOR_REVIEW' };
        expect(planVersion([waiting], '0.7.0')).toEqual({
            kind: 'blocked',
            versionString: '0.6.0',
            state: 'WAITING_FOR_REVIEW',
        });
    });
});

describe('planSubmission', () => {
    const draft: OpenReviewSubmission = { id: 'draft', state: 'READY_FOR_REVIEW', items: [] };
    const sentBack: OpenReviewSubmission = {
        id: 'sent-back',
        state: 'UNRESOLVED_ISSUES',
        items: [{ id: 'item', state: 'REJECTED', versionId: 'v' }],
    };

    test('creates a submission when none is open', () => {
        const expected: SubmissionPlan = { kind: 'create' };
        expect(planSubmission([], 'v')).toEqual(expected);
    });

    test("adds the version to a stopped run's draft", () => {
        const expected: SubmissionPlan = { kind: 'add', submissionId: 'draft' };
        expect(planSubmission([draft], 'v')).toEqual(expected);
    });

    test('resolves the rejected version in the submission Apple sent back and sends that one again', () => {
        // The draft an older run made after the rejection can't take the version: it stays in its own submission.
        const expected: SubmissionPlan = { kind: 'send', submissionId: 'sent-back', resolveItemId: 'item' };
        expect(planSubmission([draft, sentBack], 'v')).toEqual(expected);
    });

    test('only sends a submission already holding the version', () => {
        const holding: OpenReviewSubmission = {
            ...draft,
            items: [{ id: 'item', state: 'READY_FOR_REVIEW', versionId: 'v' }],
        };
        const expected: SubmissionPlan = { kind: 'send', submissionId: 'draft', resolveItemId: undefined };
        expect(planSubmission([holding], 'v')).toEqual(expected);
    });

    test('is blocked by a submission Apple sent back with another version', () => {
        const expected: SubmissionPlan = { kind: 'blocked', submissionId: 'sent-back' };
        expect(planSubmission([draft, sentBack], 'other')).toEqual(expected);
    });
});

describe('isFirstRelease', () => {
    test('until a version has been released', () => {
        expect(isFirstRelease([{ id: 'p', versionString: '1.0', state: 'PREPARE_FOR_SUBMISSION' }])).toBe(true);
        expect(isFirstRelease([{ id: 'r', versionString: '0.6.0', state: 'REPLACED_WITH_NEW_VERSION' }])).toBe(false);
    });
});

describe('shapeWhatsNew', () => {
    test('makes the release notes plain text for the App Store', () => {
        const notes = [
            'You can now **review pull requests** on the go, and `j`/`k` move through [lists](https://githq.dev/docs).',
            '',
            '## Features',
            '',
            '- Review pull requests #12 by @kedrzu',
            '- Keep snake_case names #13',
            '- Open *anything* fast by @someone-else',
            '',
            '## Fixes',
            '',
            '- A crash on launch',
            '',
            'Installers for macOS, Windows and Linux. How builds are signed: [Code signing policy](https://githq.dev/x).',
            '',
        ].join('\r\n');

        expect(shapeWhatsNew(notes)).toBe(
            [
                'You can now review pull requests on the go, and j/k move through lists.',
                '',
                'Features',
                '',
                '• Review pull requests',
                '• Keep snake_case names',
                '• Open anything fast',
                '',
                'Fixes',
                '',
                '• A crash on launch',
            ].join('\n'),
        );
    });

    test('says something when the notes are only for the desktop', () => {
        expect(shapeWhatsNew('Installers for macOS, Windows and Linux. More.\n')).toBe(WHATS_NEW_FALLBACK);
    });

    test("cuts at a line to fit Apple's limit", () => {
        const notes = Array.from({ length: 200 }, (_, index) => `- Change number ${index} with some words`).join('\n');
        const whatsNew = shapeWhatsNew(notes);

        expect(whatsNew.length).toBeLessThanOrEqual(WHATS_NEW_LIMIT);
        expect(whatsNew.endsWith('with some words\n…')).toBe(true);
    });

    test('cuts a single long line too', () => {
        expect(shapeWhatsNew('a'.repeat(5000)).length).toBeLessThanOrEqual(WHATS_NEW_LIMIT);
    });
});

describe('describeFailure', () => {
    test("names the request and each of Apple's details", () => {
        const body = {
            errors: [
                { status: '409', code: 'STATE_ERROR', title: 'Conflict', detail: 'The version is already in review.' },
                { status: '409', code: 'ENTITY_ERROR', title: 'Invalid' },
            ],
        };

        expect(describeFailure({ request: 'PATCH /v1/reviewSubmissions/1', status: 409, body: body })).toBe(
            'PATCH /v1/reviewSubmissions/1 answered 409: The version is already in review. Invalid',
        );
    });

    test("names each of the reasons Apple keeps under the error's associated errors", () => {
        const body = {
            errors: [
                {
                    status: '409',
                    detail: 'This resource cannot be reviewed, please check associated errors to see why.',
                    meta: {
                        associatedErrors: {
                            '/v1/appInfos/1': [{ code: 'STATE_ERROR.PPM.BLOCK', title: 'App submission blocked' }],
                            '/v1/appDataUsages/': [
                                {
                                    code: 'STATE_ERROR.APP_DATA_USAGES_REQUIRED',
                                    title: "Answers to what data your app collects and how it's used are needed.",
                                },
                            ],
                        },
                    },
                },
            ],
        };

        expect(describeFailure({ request: 'POST /v1/reviewSubmissionItems', status: 409, body: body })).toBe(
            'POST /v1/reviewSubmissionItems answered 409: This resource cannot be reviewed, please check associated errors to see why. ' +
                '[App submission blocked (STATE_ERROR.PPM.BLOCK)] ' +
                "[Answers to what data your app collects and how it's used are needed. (STATE_ERROR.APP_DATA_USAGES_REQUIRED)]",
        );
    });

    test('names the status when the body says nothing', () => {
        expect(describeFailure({ request: 'GET /v1/apps', status: 502, body: null })).toBe('GET /v1/apps answered 502');
    });
});
