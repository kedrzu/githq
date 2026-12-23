// The rules of submitting a Stable release of the iPhone app to the App Store (mobile D5), pure: the token App Store
// Connect takes, which versions may be submitted, what the App Store version found there means for the submission, which
// review submission takes it, the "What's New" text made from the release notes, and Apple's errors made readable.
// `appStoreSubmit.ts` does the requests.
// CI runs this with bun and without `bun install`, so it imports only Node's built-ins and its sibling.

import { sign } from 'node:crypto';

import { getField } from './getField.js';
import { INSTALLERS_NOTE, parseStableTag } from './releasePlan.js';

/** The most App Store Connect accepts in "What's New". */
export const WHATS_NEW_LIMIT = 4000;

/** "What's New" for notes with nothing in them for a phone. */
export const WHATS_NEW_FALLBACK = 'Bug fixes and improvements.';

/** Every `appVersionState` App Store Connect documents for an App Store version (API 4.6, 2026-12-08). */
export const APP_VERSION_STATES = [
    'ACCEPTED',
    'DEVELOPER_REJECTED',
    'IN_REVIEW',
    'INVALID_BINARY',
    'METADATA_REJECTED',
    'PENDING_APPLE_RELEASE',
    'PENDING_DEVELOPER_RELEASE',
    'PREPARE_FOR_SUBMISSION',
    'PROCESSING_FOR_DISTRIBUTION',
    'READY_FOR_DISTRIBUTION',
    'READY_FOR_REVIEW',
    'REJECTED',
    'REPLACED_WITH_NEW_VERSION',
    'WAITING_FOR_EXPORT_COMPLIANCE',
    'WAITING_FOR_REVIEW',
] as const;

// Apple takes a token for up to 20 minutes; a few short of that leaves room for a slow clock.
const TOKEN_LIFETIME_SECONDS = 15 * 60;
// What a release note's line ends with for GitHub's readers, meaningless in the App Store: ` #12 by @login`.
const LINE_REFERENCE = /(?: #\d+)?(?: by @[\w-]+)?$/;
const ELLIPSIS = '…';

export type AppVersionState = (typeof APP_VERSION_STATES)[number];

/** An App Store version of the app, as the submission reads it. */
export interface AppStoreVersion {
    id: string;
    versionString: string;
    state: AppVersionState;
}

/** What App Store Connect's state of a version means here. */
export type VersionStage =
    /** Not yet submitted: its build, notes and release type can still change. */
    | 'editable'
    /** With Apple: waiting for or in review, or approved and on its way out. */
    | 'submitted'
    /** Rejected by Apple, or its build was. */
    | 'rejected'
    /** Out in the App Store, or once was. */
    | 'released';

/**
 * What to do about the version being released, from the app's App Store versions:
 * - `create`: there is none to reuse, so a new one is made;
 * - `reuse`: this one, renamed to the release's version when `rename` (the placeholder App Store Connect makes with the
 *   app, or an earlier version Apple rejected, whose fix this release is: App Store Connect keeps one unreleased
 *   version at a time);
 * - `done`: this version is already with Apple or out, so nothing is submitted again;
 * - `rejected`: Apple rejected this version, which the phone skips: the fix ships with the next release (mobile D5);
 * - `blocked`: another version is with Apple, and App Store Connect takes no new version until it is out or rejected.
 */
export type VersionPlan =
    | { kind: 'create' }
    | { kind: 'reuse'; id: string; rename: boolean }
    | { kind: 'done'; state: AppVersionState }
    | { kind: 'rejected'; state: AppVersionState }
    | { kind: 'blocked'; versionString: string; state: AppVersionState };

/**
 * A review submission of the app still open to this script: `READY_FOR_REVIEW` is a draft not yet sent (what a run that
 * stopped halfway leaves), `UNRESOLVED_ISSUES` is one Apple sent back with a rejected item.
 */
export interface OpenReviewSubmission {
    id: string;
    state: 'READY_FOR_REVIEW' | 'UNRESOLVED_ISSUES';
    items: readonly ReviewSubmissionItem[];
}

/** An item of a review submission, as the submission reads it. */
export interface ReviewSubmissionItem {
    id: string;
    /** `READY_FOR_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED` or `REMOVED` (API 4.6, 2026-12-08). */
    state: string;
    /** The App Store version the item is, if it is one. */
    versionId: string | undefined;
}

/**
 * How the version goes to App Review, from the app's open review submissions (`OpenReviewSubmission`):
 * - `create`: there is none, so a new one is made, the version added to it and sent;
 * - `add`: the version is added to this draft, which is then sent;
 * - `send`: this submission holds the version already, so it is only sent, after its item is marked resolved when
 *   `resolveItemId` (Apple rejected it: the submission was sent back, and a rejected item must be resolved before the
 *   submission is sent again);
 * - `blocked`: Apple sent back a submission holding another version: it takes no new items, and the version can't be
 *   sent for review while it is open.
 */
export type SubmissionPlan =
    | { kind: 'create' }
    | { kind: 'add'; submissionId: string }
    | { kind: 'send'; submissionId: string; resolveItemId: string | undefined }
    | { kind: 'blocked'; submissionId: string };

export interface CreateTokenParams {
    /** The API key's Key ID. */
    keyId: string;
    /** The team's Issuer ID. */
    issuerId: string;
    /** The `.p8` file's contents, a PEM PKCS#8 P-256 key. */
    privateKey: string;
    /** Seconds since the epoch. */
    now: number;
}

/**
 * A token for App Store Connect's API: a JWT signed with the API key (ES256), for the API's audience, valid 15 minutes.
 * @__NO_SIDE_EFFECTS__
 */
export function createToken({ keyId, issuerId, privateKey, now }: CreateTokenParams): string {
    const header = encodePart({ alg: 'ES256', kid: keyId, typ: 'JWT' });
    const claims = encodePart({
        iss: issuerId,
        iat: now,
        exp: now + TOKEN_LIFETIME_SECONDS,
        aud: 'appstoreconnect-v1',
    });
    const signature = sign('sha256', Buffer.from(`${header}.${claims}`), {
        key: privateKey,
        // JWT's form of an ECDSA signature, the two numbers side by side, not DER.
        dsaEncoding: 'ieee-p1363',
    });
    return `${header}.${claims}.${signature.toString('base64url')}`;
}

/**
 * The version a stable tag (`v0.7.0`) or version (`0.7.0`) names, or `undefined` for anything else: a prerelease
 * (`0.8.0-dev.214`) never reaches the App Store.
 * @__NO_SIDE_EFFECTS__
 */
export function parseStableVersion(value: string): string | undefined {
    const tag = value.startsWith('v') ? value : `v${value}`;
    return parseStableTag(tag) && tag.slice(1);
}

/** @__NO_SIDE_EFFECTS__ */
export function isAppVersionState(value: string): value is AppVersionState {
    return APP_VERSION_STATES.some(state => state === value);
}

/** @__NO_SIDE_EFFECTS__ */
export function getVersionStage(state: AppVersionState): VersionStage {
    switch (state) {
        // `READY_FOR_REVIEW` is in a review submission not yet sent: what a run that stopped halfway leaves.
        case 'PREPARE_FOR_SUBMISSION':
        case 'DEVELOPER_REJECTED':
        case 'READY_FOR_REVIEW':
            return 'editable';
        case 'WAITING_FOR_EXPORT_COMPLIANCE':
        case 'WAITING_FOR_REVIEW':
        case 'IN_REVIEW':
        case 'ACCEPTED':
        case 'PENDING_APPLE_RELEASE':
        case 'PENDING_DEVELOPER_RELEASE':
        case 'PROCESSING_FOR_DISTRIBUTION':
            return 'submitted';
        case 'REJECTED':
        case 'METADATA_REJECTED':
        case 'INVALID_BINARY':
            return 'rejected';
        case 'READY_FOR_DISTRIBUTION':
        case 'REPLACED_WITH_NEW_VERSION':
            return 'released';
        default: {
            const unknown: never = state;
            throw new Error(`Unknown App Store version state ${String(unknown)}`);
        }
    }
}

/**
 * What to do about `versionString` given the app's App Store versions (`VersionPlan`). The version itself decides
 * first, then any other one not yet released.
 * @__NO_SIDE_EFFECTS__
 */
export function planVersion(versions: readonly AppStoreVersion[], versionString: string): VersionPlan {
    const same = versions.find(version => version.versionString === versionString);
    if (same) {
        const stage = getVersionStage(same.state);
        switch (stage) {
            case 'editable':
                return { kind: 'reuse', id: same.id, rename: false };
            case 'submitted':
            case 'released':
                return { kind: 'done', state: same.state };
            case 'rejected':
                return { kind: 'rejected', state: same.state };
            default: {
                const unknown: never = stage;
                throw new Error(`Unknown stage ${String(unknown)}`);
            }
        }
    }

    const submitted = versions.find(version => getVersionStage(version.state) === 'submitted');
    if (submitted) {
        return { kind: 'blocked', versionString: submitted.versionString, state: submitted.state };
    }

    const unreleased = versions.find(version => {
        const stage = getVersionStage(version.state);
        return stage === 'editable' || stage === 'rejected';
    });
    return unreleased ? { kind: 'reuse', id: unreleased.id, rename: true } : { kind: 'create' };
}

/**
 * How `versionId` goes to App Review given the app's open review submissions (`SubmissionPlan`). A rejected version
 * stays an item of the submission Apple sent back (`UNRESOLVED_ISSUES`): Apple moves it to no other submission and
 * takes no new items into that one, so the next release, which reuses that version, sends that same submission again.
 * @__NO_SIDE_EFFECTS__
 */
export function planSubmission(submissions: readonly OpenReviewSubmission[], versionId: string): SubmissionPlan {
    for (const submission of submissions) {
        const item = submission.items.find(candidate => candidate.versionId === versionId);
        if (item) {
            return {
                kind: 'send',
                submissionId: submission.id,
                resolveItemId: item.state === 'REJECTED' ? item.id : undefined,
            };
        }
    }

    const sentBack = submissions.find(submission => submission.state === 'UNRESOLVED_ISSUES');
    if (sentBack) {
        return { kind: 'blocked', submissionId: sentBack.id };
    }

    const draft = submissions.find(submission => submission.state === 'READY_FOR_REVIEW');
    return draft ? { kind: 'add', submissionId: draft.id } : { kind: 'create' };
}

/**
 * Whether no version of the app was ever released: App Store Connect refuses "What's New" on an app's first version.
 * @__NO_SIDE_EFFECTS__
 */
export function isFirstRelease(versions: readonly AppStoreVersion[]): boolean {
    return !versions.some(version => getVersionStage(version.state) === 'released');
}

/**
 * The App Store's "What's New" from a Stable release's Markdown notes: plain text, the desktop installers' paragraph
 * left out, each change a `•` line without its `#12 by @login`, and cut at a line to fit Apple's limit.
 * @__NO_SIDE_EFFECTS__
 */
export function shapeWhatsNew(notes: string): string {
    const paragraphs = notes
        .replaceAll('\r\n', '\n')
        .replaceAll(/<!--[\s\S]*?-->/g, '')
        .split(/\n\s*\n/)
        .filter(paragraph => !paragraph.trim().startsWith(INSTALLERS_NOTE));

    const text = paragraphs
        .map(paragraph =>
            paragraph
                .split('\n')
                .map(line => toPlainLine(line))
                .filter(line => line !== '')
                .join('\n'),
        )
        .filter(paragraph => paragraph !== '')
        .join('\n\n');

    return text === '' ? WHATS_NEW_FALLBACK : fitLimit(text);
}

export interface DescribeFailureParams {
    /** The request as the log names it, such as `GET /v1/apps`. */
    request: string;
    status: number;
    /** The response's parsed JSON body. */
    body: unknown;
}

/**
 * One line about a failed request: the request, the status and each of Apple's `errors[].detail` (its `title` where a
 * detail is missing), then the reasons Apple keeps under `meta.associatedErrors` — what blocks a submission, such as
 * unpublished App Privacy answers or an unanswered compliance form — each as its `title` and `code`, so that a run's log
 * says what Apple refused and why.
 * @__NO_SIDE_EFFECTS__
 */
export function describeFailure({ request, status, body }: DescribeFailureParams): string {
    const errors = getField(body, 'errors');
    const details = Array.isArray(errors) ? errors.flatMap(describeError) : [];
    return details.length > 0 ? `${request} answered ${status}: ${details.join(' ')}` : `${request} answered ${status}`;
}

function describeError(error: unknown): string[] {
    const detail = getField(error, 'detail') ?? getField(error, 'title');
    const associated = getField(getField(error, 'meta'), 'associatedErrors');
    const reasons =
        associated && typeof associated === 'object'
            ? Object.values(associated).flatMap((list: unknown) =>
                  Array.isArray(list) ? list.flatMap(describeReason) : [],
              )
            : [];
    return [...(typeof detail === 'string' ? [detail] : []), ...reasons];
}

function describeReason(reason: unknown): string[] {
    const title = getField(reason, 'title') ?? getField(reason, 'detail');
    const code = getField(reason, 'code');
    if (typeof title !== 'string') {
        return [];
    }
    return [typeof code === 'string' ? `[${title} (${code})]` : `[${title}]`];
}

function encodePart(value: object) {
    return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** A Markdown line as plain text: a heading's words, a list item as `• …` without its reference, no inline marks. */
function toPlainLine(line: string) {
    const heading = /^#{1,6}\s+(.*)$/.exec(line.trim());
    if (heading) {
        return stripInline(heading[1] ?? '');
    }

    const item = /^\s*[-*+]\s+(.*)$/.exec(line);
    if (item) {
        return `• ${stripInline(item[1] ?? '').replace(LINE_REFERENCE, '')}`;
    }

    return stripInline(line).trim();
}

function stripInline(text: string) {
    return (
        text
            .replaceAll(/!\[[^\]]*\]\([^)]*\)/g, '')
            .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1')
            .replaceAll(/<(https?:[^>]+)>/g, '$1')
            .replaceAll(/`([^`]*)`/g, '$1')
            .replaceAll(/(\*\*|__)(\S(?:.*?\S)?)\1/g, '$2')
            // A single `*` or `_` only around words, so `snake_case` keeps its underscore.
            .replaceAll(/(^|[^\w*])([*_])(\S(?:.*?\S)?)\2(?![\w*])/g, '$1$3')
            .trim()
    );
}

function fitLimit(text: string) {
    if (text.length <= WHATS_NEW_LIMIT) {
        return text;
    }

    // Room for the line break and the ellipsis after it.
    const cut = text.slice(0, WHATS_NEW_LIMIT - ELLIPSIS.length - 1);
    const lineEnd = cut.lastIndexOf('\n');
    return `${(lineEnd > 0 ? cut.slice(0, lineEnd) : cut).trimEnd()}\n${ELLIPSIS}`;
}
