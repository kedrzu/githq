import { isPlainObject } from '@nzyme/utils/isPlainObject.js';

import { getRepositoryRestPath } from '../utils/getRepositoryRestPath.js';
import { isGitHubGone } from '../utils/isGitHubGone.js';
import { conditionalGet } from './conditionalGet.js';
import type { GitHubRestRequester } from './createGitHubRestRequester.js';
import { readWorkflowRun } from './readWorkflowRuns.js';
import type { GitHubWorkflowRun } from './readWorkflowRuns.js';

/** A run as its own answer gives it: what the lists do, and what a run's summary says besides. */
export interface GitHubWorkflowRunDetail extends GitHubWorkflowRun {
    /** The workflow's name at the time of the run; `null` when GitHub gives none. */
    readonly workflowName: string | null;
    /** The whole message of the commit it ran on; `null` when GitHub gives none. */
    readonly headCommitMessage: string | null;
    /** The workflow file it ran (`.github/workflows/deploy.yml`); `null` when GitHub gives none. */
    readonly path: string | null;
    /** The pull requests of its head branch, as GitHub links them; none for a run off a fork's pull request. */
    readonly pullRequests: readonly GitHubWorkflowRunPullRequest[];
}

/** A pull request a run belongs to. */
export interface GitHubWorkflowRunPullRequest {
    readonly number: number;
    readonly headRef: string;
    readonly baseRef: string;
}

/** Which run to read, and the ETag of the last answer. */
export interface GetWorkflowRunParams {
    /** `owner/name`. */
    nameWithOwner: string;
    runId: number;
    etag?: string;
}

/** Nothing changed since the ETag (free), the run, or GitHub no longer has it. */
export type GetWorkflowRunResult =
    | { status: 304 }
    | {
          status: 200;
          /** `undefined` when GitHub sent none — the next call cannot be conditional. */
          etag: string | undefined;
          run: GitHubWorkflowRunDetail;
      }
    | { status: 'gone' };

/**
 * Reads one run of a repository's workflows (`GET /repos/{o}/{r}/actions/runs/{id}`) with `If-None-Match`.
 *
 * Throws {@link GitHubApiError} when GitHub refuses other than with "gone", or the answer is not a run.
 */
export async function getWorkflowRun(
    rest: GitHubRestRequester,
    params: GetWorkflowRunParams,
): Promise<GetWorkflowRunResult> {
    const { nameWithOwner, runId, etag } = params;
    try {
        const answer = await conditionalGet(rest, {
            url: `${getRepositoryRestPath(nameWithOwner)}/actions/runs/${runId}`,
            etag,
        });
        if (answer.status === 304) {
            return answer;
        }

        const { body } = answer;
        const run = readWorkflowRun(answer.status, body);
        return {
            status: 200,
            etag: answer.etag,
            run: {
                ...run,
                workflowName: isPlainObject(body) && typeof body.name === 'string' ? body.name : null,
                headCommitMessage: readHeadCommitMessage(body),
                path: isPlainObject(body) && typeof body.path === 'string' ? body.path : null,
                pullRequests: readPullRequests(body),
            },
        };
    } catch (error) {
        if (isGitHubGone(error)) {
            return { status: 'gone' };
        }

        throw error;
    }
}

function readHeadCommitMessage(body: unknown) {
    if (!isPlainObject(body) || !isPlainObject(body.head_commit)) {
        return null;
    }

    return typeof body.head_commit.message === 'string' ? body.head_commit.message : null;
}

function readPullRequests(body: unknown) {
    const pullRequests: GitHubWorkflowRunPullRequest[] = [];
    if (!isPlainObject(body) || !Array.isArray(body.pull_requests)) {
        return pullRequests;
    }

    for (const entry of body.pull_requests) {
        if (
            isPlainObject(entry) &&
            typeof entry.number === 'number' &&
            isPlainObject(entry.head) &&
            typeof entry.head.ref === 'string' &&
            isPlainObject(entry.base) &&
            typeof entry.base.ref === 'string'
        ) {
            pullRequests.push({ number: entry.number, headRef: entry.head.ref, baseRef: entry.base.ref });
        }
    }

    return pullRequests;
}
