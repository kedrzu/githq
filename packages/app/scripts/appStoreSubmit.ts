import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

import type { AppStoreVersion, OpenReviewSubmission } from './appStoreSubmission.js';
import {
    createToken,
    describeFailure,
    isAppVersionState,
    isFirstRelease,
    parseStableVersion,
    planSubmission,
    planVersion,
    shapeWhatsNew,
} from './appStoreSubmission.js';
import { fail } from './fail.js';
import { getField } from './getField.js';
import { option } from './option.js';
import { report } from './report.js';

// Submits a Stable release of the iPhone app to the App Store (mobile D5), run by `.github/workflows/ios-submit.yml` with
// plain bun, without `bun install`:
//   appStoreSubmit.ts submit --version <x.y.z> --build <number> --notes <file>
//     Waits until App Store Connect has processed the build `release.yml` uploaded, makes (or reuses) the App Store
//     version, released by Apple once approved, with the notes as "What's New", attaches the build and sends it to review.
//   appStoreSubmit.ts status [--version <x.y.z>]
//     Reads only: the app, its latest builds (of that version) and its App Store versions with their states.
// The API key comes from the environment: `APPLE_API_KEY` (Key ID), `APPLE_API_ISSUER` (Issuer ID) and
// `APPLE_API_KEY_PATH`, the `.p8` file. Neither the key nor a token is ever printed.
// The requests are App Store Connect API 4.6's (read 2026-12-08): a version goes to review through `reviewSubmissions`
// and `reviewSubmissionItems`; the older `appStoreVersionSubmissions` can no longer be created.

const API = 'https://api.appstoreconnect.apple.com';
const BUNDLE_ID = 'dev.githq.mobile';
const LOCALE = 'en-US';
const USAGE =
    'usage: appStoreSubmit.ts submit --version <x.y.z> --build <number> --notes <file> | status [--version <x.y.z>]';
// Processing takes up to half an hour after the upload, which `release.yml` may still be doing when the release is
// published.
const BUILD_WAIT_MS = 60 * 60 * 1000;
const BUILD_POLL_MS = 60 * 1000;

/** A JSON:API resource, as App Store Connect returns it. */
interface Resource {
    id: string;
    attributes: unknown;
    relationships: unknown;
}

interface Api {
    request(params: RequestParams): Promise<unknown>;
}

export interface RequestParams {
    method: string;
    path: string;
    body?: object;
}

interface ApiKey {
    keyId: string;
    issuerId: string;
    privateKey: string;
}

interface WaitForBuildParams {
    api: Api;
    appId: string;
    version: string;
    buildNumber: string;
}

interface SetWhatsNewParams {
    api: Api;
    versionId: string;
    whatsNew: string;
}

interface SubmitForReviewParams {
    api: Api;
    appId: string;
    versionId: string;
}

interface Build {
    id: string;
    version: string;
    processingState: string;
}

class AppStoreConnectError extends Error {}

await main(process.argv.slice(2));

async function main([command, ...args]: string[]) {
    try {
        switch (command) {
            case 'submit':
                await submit(args);
                break;
            case 'status':
                await status(args);
                break;
            default:
                fail(USAGE);
        }
    } catch (error) {
        // A failed request's message is `describeFailure`'s, which holds nothing of the key or the token.
        if (error instanceof AppStoreConnectError) {
            fail(error.message);
        }
        throw error;
    }
}

async function submit(args: string[]) {
    const versionArg = option(args, '--version') ?? '';
    const buildNumber = option(args, '--build');
    const notesFile = option(args, '--notes');
    // The workflow's `if:` lets only a stable tag through; this holds even if it someday doesn't.
    const version = parseStableVersion(versionArg);
    if (!version) {
        fail(
            `--version must be a stable version, three numbers (0.7.0), not "${versionArg}": only those reach the App Store`,
        );
    }
    if (!buildNumber || !notesFile) {
        fail(USAGE);
    }

    const key = readApiKey();
    const api = createApi(key);
    const app = await findApp(api);
    const versions = await listVersions(api, app.id);

    // Before waiting for the build, so a run repeated for a version Apple already has ends at once.
    const plan = planVersion(versions, version);
    if (plan.kind === 'done') {
        report(`githq ${version} is already submitted to the App Store (${plan.state}): nothing to do.`);
        return;
    }
    if (plan.kind === 'rejected') {
        fail(
            `Apple rejected githq ${version} (${plan.state}); it is not submitted again. The phone skips this version: the fix ships with the next release (docs/desktop/RELEASING.md).`,
        );
    }
    if (plan.kind === 'blocked') {
        fail(
            `githq ${plan.versionString} is still with Apple (${plan.state}), and App Store Connect takes no new version until it is released or rejected. Re-run this workflow once it is.`,
        );
    }

    const build = await waitForBuild({ api, appId: app.id, version, buildNumber });

    let versionId: string;
    if (plan.kind === 'create') {
        const created = await api.request({
            method: 'POST',
            path: '/v1/appStoreVersions',
            body: {
                data: {
                    type: 'appStoreVersions',
                    attributes: { platform: 'IOS', versionString: version, releaseType: 'AFTER_APPROVAL' },
                    relationships: { app: { data: { type: 'apps', id: app.id } } },
                },
            },
        });
        versionId = readResource(created).id;
        console.info(`Created the App Store version ${version}`);
    } else {
        versionId = plan.id;
        await api.request({
            method: 'PATCH',
            path: `/v1/appStoreVersions/${versionId}`,
            body: {
                data: {
                    type: 'appStoreVersions',
                    id: versionId,
                    attributes: { ...(plan.rename ? { versionString: version } : {}), releaseType: 'AFTER_APPROVAL' },
                },
            },
        });
        console.info(`Reusing the unsubmitted App Store version ${versionId} as ${version}`);
    }

    if (isFirstRelease(versions)) {
        console.info(`::notice::The app's first version: App Store Connect takes no "What's New" for it.`);
    } else {
        await setWhatsNew({ api, versionId, whatsNew: shapeWhatsNew(readFileSync(notesFile, 'utf8')) });
    }

    await api.request({
        method: 'PATCH',
        path: `/v1/appStoreVersions/${versionId}/relationships/build`,
        body: {
            data: { type: 'builds', id: build.id },
        },
    });
    console.info(`Attached build ${build.version}`);

    await submitForReview({ api, appId: app.id, versionId });
    report(
        `Submitted githq ${version} (${build.version}) for App Review. Apple releases it to the App Store once it approves it.`,
    );
}

async function status(args: string[]) {
    const version = option(args, '--version');
    const api = createApi(readApiKey());
    const app = await findApp(api);
    console.info(`App ${app.id}: ${readString(app.attributes, 'name')} (${readString(app.attributes, 'bundleId')})`);

    const query = new URLSearchParams({
        'filter[app]': app.id,
        sort: '-uploadedDate',
        limit: '10',
        'fields[builds]': 'version,processingState,uploadedDate',
    });
    if (version) {
        query.set('filter[preReleaseVersion.version]', version);
    }
    for (const build of readResources(await api.request({ method: 'GET', path: `/v1/builds?${query}` }))) {
        const attributes = build.attributes;
        console.info(
            `Build ${readString(attributes, 'version')}: ${readString(attributes, 'processingState')}, uploaded ${readString(attributes, 'uploadedDate')}`,
        );
    }

    for (const { versionString, state } of await listVersions(api, app.id)) {
        console.info(`App Store version ${versionString}: ${state}`);
    }
}

/** Requests to App Store Connect, each with a fresh token, failing with Apple's own words. */
function createApi(key: ApiKey): Api {
    return { request };

    async function request({ method, path, body }: RequestParams): Promise<unknown> {
        const token = createToken({ ...key, now: Math.floor(Date.now() / 1000) });
        const response = await fetch(`${API}${path}`, {
            method,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(body ? { 'Content-Type': 'application/json' } : {}),
            },
            body: body ? JSON.stringify(body) : undefined,
        });
        const text = await response.text();
        const json = readJson(text);
        if (!response.ok) {
            // The path without its query: the request is named, not every filter.
            throw new AppStoreConnectError(
                describeFailure({ request: `${method} ${path.split('?')[0]}`, status: response.status, body: json }),
            );
        }
        return json;
    }
}

async function findApp(api: Api) {
    const query = new URLSearchParams({ 'filter[bundleId]': BUNDLE_ID, 'fields[apps]': 'name,bundleId' });
    const apps = readResources(await api.request({ method: 'GET', path: `/v1/apps?${query}` }));
    // The filter matches more than the exact identifier (`dev.githq.mobile.widget` would match too).
    const app = apps.find(({ attributes }) => readString(attributes, 'bundleId') === BUNDLE_ID);
    if (!app) {
        throw new AppStoreConnectError(`App Store Connect has no app ${BUNDLE_ID} (docs/desktop/RELEASING.md)`);
    }
    return app;
}

async function listVersions(api: Api, appId: string): Promise<AppStoreVersion[]> {
    const query = new URLSearchParams({
        'filter[platform]': 'IOS',
        'fields[appStoreVersions]': 'versionString,appVersionState',
        limit: '200',
    });
    const resources = readResources(
        await api.request({ method: 'GET', path: `/v1/apps/${appId}/appStoreVersions?${query}` }),
    );
    return resources.map(({ id, attributes }) => {
        const state = readString(attributes, 'appVersionState');
        if (!isAppVersionState(state)) {
            throw new AppStoreConnectError(`App Store version ${id} is in a state this script doesn't know: ${state}`);
        }
        return { id, versionString: readString(attributes, 'versionString'), state };
    });
}

/** The build once App Store Connect has processed it and found it valid; it fails on an invalid one or after an hour. */
async function waitForBuild({ api, appId, version, buildNumber }: WaitForBuildParams) {
    const query = new URLSearchParams({
        'filter[app]': appId,
        'filter[preReleaseVersion.version]': version,
        'filter[version]': buildNumber,
        'fields[builds]': 'version,processingState',
        limit: '1',
    });
    const deadline = Date.now() + BUILD_WAIT_MS;
    for (;;) {
        const build = readResources(await api.request({ method: 'GET', path: `/v1/builds?${query}` })).map(
            readBuild,
        )[0];
        if (build?.processingState === 'VALID') {
            return build;
        }
        if (build?.processingState === 'FAILED' || build?.processingState === 'INVALID') {
            throw new AppStoreConnectError(
                `App Store Connect found build ${version} (${buildNumber}) ${build.processingState}: its email to the account holder says why`,
            );
        }
        if (Date.now() > deadline) {
            throw new AppStoreConnectError(
                build
                    ? `Build ${version} (${buildNumber}) is still ${build.processingState} after an hour: re-run this workflow later`
                    : `App Store Connect has no build ${version} (${buildNumber}) after an hour: did the Release run's iOS build upload it?`,
            );
        }
        console.info(`Build ${version} (${buildNumber}): ${build?.processingState ?? 'not in App Store Connect yet'}`);
        await sleep(BUILD_POLL_MS);
    }
}

async function setWhatsNew({ api, versionId, whatsNew }: SetWhatsNewParams) {
    const query = new URLSearchParams({ 'filter[locale]': LOCALE });
    const localization = readResources(
        await api.request({
            method: 'GET',
            path: `/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations?${query}`,
        }),
    )[0];
    if (localization) {
        await api.request({
            method: 'PATCH',
            path: `/v1/appStoreVersionLocalizations/${localization.id}`,
            body: {
                data: { type: 'appStoreVersionLocalizations', id: localization.id, attributes: { whatsNew } },
            },
        });
    } else {
        await api.request({
            method: 'POST',
            path: '/v1/appStoreVersionLocalizations',
            body: {
                data: {
                    type: 'appStoreVersionLocalizations',
                    attributes: { locale: LOCALE, whatsNew },
                    relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } } },
                },
            },
        });
    }
    console.info(`Set the ${LOCALE} "What's New" (${whatsNew.length} characters)`);
}

/**
 * Sends the version to App Review through the review submission `planSubmission` picks: a new one, the draft a stopped
 * run left, or the one Apple sent back holding this version after rejecting it.
 */
async function submitForReview({ api, appId, versionId }: SubmitForReviewParams) {
    const plan = planSubmission(await listOpenSubmissions(api, appId), versionId);

    let submissionId: string;
    switch (plan.kind) {
        case 'blocked':
            throw new AppStoreConnectError(
                `Review submission ${plan.submissionId} holds another version Apple rejected, and App Store Connect takes nothing new until it is resolved: resubmit or remove that version in App Store Connect → App Review, then re-run this workflow`,
            );
        case 'send':
            submissionId = plan.submissionId;
            if (plan.resolveItemId) {
                // App Store Connect's "Update Review": without it, sending answers that the version isn't ready.
                await api.request({
                    method: 'PATCH',
                    path: `/v1/reviewSubmissionItems/${plan.resolveItemId}`,
                    body: {
                        data: { type: 'reviewSubmissionItems', id: plan.resolveItemId, attributes: { resolved: true } },
                    },
                });
                console.info(`Resubmitting the review submission ${submissionId} Apple sent back`);
            }
            break;
        case 'create':
        case 'add':
            submissionId =
                plan.kind === 'add'
                    ? plan.submissionId
                    : readResource(
                          await api.request({
                              method: 'POST',
                              path: '/v1/reviewSubmissions',
                              body: {
                                  data: {
                                      type: 'reviewSubmissions',
                                      attributes: { platform: 'IOS' },
                                      relationships: { app: { data: { type: 'apps', id: appId } } },
                                  },
                              },
                          }),
                      ).id;
            await api.request({
                method: 'POST',
                path: '/v1/reviewSubmissionItems',
                body: {
                    data: {
                        type: 'reviewSubmissionItems',
                        relationships: {
                            reviewSubmission: { data: { type: 'reviewSubmissions', id: submissionId } },
                            appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
                        },
                    },
                },
            });
            break;
        default: {
            const unknown: never = plan;
            throw new Error(`Unknown submission plan ${String(unknown)}`);
        }
    }

    await api.request({
        method: 'PATCH',
        path: `/v1/reviewSubmissions/${submissionId}`,
        body: {
            data: { type: 'reviewSubmissions', id: submissionId, attributes: { submitted: true } },
        },
    });
}

/** The app's iOS review submissions not yet with Apple, each with its items. */
async function listOpenSubmissions(api: Api, appId: string): Promise<OpenReviewSubmission[]> {
    const query = new URLSearchParams({
        'filter[platform]': 'IOS',
        'filter[state]': 'READY_FOR_REVIEW,UNRESOLVED_ISSUES',
    });
    const submissions = readResources(
        await api.request({ method: 'GET', path: `/v1/apps/${appId}/reviewSubmissions?${query}` }),
    );
    const open: OpenReviewSubmission[] = [];
    for (const { id, attributes } of submissions) {
        const state = readString(attributes, 'state');
        if (state !== 'READY_FOR_REVIEW' && state !== 'UNRESOLVED_ISSUES') {
            throw new AppStoreConnectError(`Review submission ${id} is ${state}, which the filter left out`);
        }
        const items = readResources(
            await api.request({ method: 'GET', path: `/v1/reviewSubmissions/${id}/items?include=appStoreVersion` }),
        );
        open.push({
            id,
            state,
            items: items.map(item => ({
                id: item.id,
                state: readString(item.attributes, 'state'),
                versionId:
                    readString(getField(getField(item.relationships, 'appStoreVersion'), 'data'), 'id') || undefined,
            })),
        });
    }
    return open;
}

function readApiKey(): ApiKey {
    const keyId = process.env.APPLE_API_KEY;
    const issuerId = process.env.APPLE_API_ISSUER;
    const keyPath = process.env.APPLE_API_KEY_PATH;
    if (!keyId || !issuerId || !keyPath) {
        fail('APPLE_API_KEY, APPLE_API_ISSUER and APPLE_API_KEY_PATH (the .p8 file) must be set');
    }
    return { keyId, issuerId, privateKey: readFileSync(keyPath, 'utf8') };
}

function readJson(text: string): unknown {
    if (text === '') {
        return null;
    }
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function readResources(json: unknown): Resource[] {
    const data = getField(json, 'data');
    if (!Array.isArray(data)) {
        throw new AppStoreConnectError('App Store Connect answered without a list of resources');
    }
    return data.map((item: unknown) => toResource(item));
}

function readResource(json: unknown): Resource {
    return toResource(getField(json, 'data'));
}

function toResource(value: unknown): Resource {
    const id = getField(value, 'id');
    if (typeof id !== 'string') {
        throw new AppStoreConnectError('App Store Connect answered with a resource without an id');
    }
    return { id, attributes: getField(value, 'attributes'), relationships: getField(value, 'relationships') };
}

function readBuild({ id, attributes }: Resource): Build {
    return {
        id,
        version: readString(attributes, 'version'),
        processingState: readString(attributes, 'processingState'),
    };
}

function readString(value: unknown, key: string): string {
    const field = getField(value, key);
    return typeof field === 'string' ? field : '';
}
