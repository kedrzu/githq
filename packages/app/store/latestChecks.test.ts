/// <reference types="bun" />
import { expect, test } from 'bun:test';

import type { PullRequestCheckFieldsFragment } from '@githq/github/generated.gen.js';

import { latestChecks } from './latestChecks.js';

const FIRST = '2026-12-09T15:39:36Z';
const AGAIN = '2026-12-09T16:12:17Z';

interface RunOptions {
    readonly id: string;
    readonly name: string;
    readonly createdAt: string;
    readonly workflow?: string | null;
    readonly event?: string;
}

function run({ id, name, createdAt, workflow = 'W_build', event = 'pull_request' }: RunOptions) {
    const check: PullRequestCheckFieldsFragment = {
        __typename: 'CheckRun',
        id,
        databaseId: null,
        name,
        status: 'COMPLETED',
        conclusion: 'SUCCESS',
        detailsUrl: null,
        startedAt: null,
        completedAt: null,
        checkSuite: {
            createdAt,
            app: { slug: workflow === null ? 'other' : 'github-actions' },
            workflowRun: workflow === null ? null : { event, workflow: { id: workflow, name: 'Build' } },
        },
    };
    return check;
}

test('a workflow run again on the same commit leaves only its latest run of each job, in the order read', () => {
    const checks = [
        run({ id: 'CR_build_again', name: 'Build', createdAt: AGAIN }),
        run({ id: 'CR_build', name: 'Build', createdAt: FIRST }),
        run({ id: 'CR_todo', name: 'TODO', createdAt: FIRST, workflow: 'W_todo' }),
        null,
        run({ id: 'CR_todo_again', name: 'TODO', createdAt: AGAIN, workflow: 'W_todo' }),
    ];

    expect(latestChecks(checks).map(check => check.id)).toEqual(['CR_build_again', 'CR_todo_again']);
});

test('runs on another event, of another workflow or app, and commit statuses all stay', () => {
    const status: PullRequestCheckFieldsFragment = {
        __typename: 'StatusContext',
        id: 'SC_1',
        context: 'Build',
        state: 'SUCCESS',
        targetUrl: null,
        createdAt: FIRST,
    };
    const checks = [
        run({ id: 'CR_pr', name: 'Build', createdAt: FIRST }),
        run({ id: 'CR_push', name: 'Build', createdAt: AGAIN, event: 'push' }),
        run({ id: 'CR_other_workflow', name: 'Build', createdAt: AGAIN, workflow: 'W_release' }),
        run({ id: 'CR_app', name: 'Build', createdAt: AGAIN, workflow: null }),
        status,
    ];

    expect(latestChecks(checks).map(check => check.id)).toEqual([
        'CR_pr',
        'CR_push',
        'CR_other_workflow',
        'CR_app',
        'SC_1',
    ]);
});
