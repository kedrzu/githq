/// <reference types="bun" />
import { expect, test } from 'bun:test';

import type { PullRequestCheckFieldsFragment } from '@githq/github/generated.gen.js';

import { toItemCheck } from './toItemCheck.js';

const RUN = {
    __typename: 'CheckRun' as const,
    id: 'CR_1',
    name: 'build',
    status: 'COMPLETED' as const,
    conclusion: 'FAILURE' as const,
    detailsUrl: null,
    startedAt: null,
    completedAt: null,
};

test('only an Actions check run tells its job: another app’s check run and a commit status have none', () => {
    const actions: PullRequestCheckFieldsFragment = {
        ...RUN,
        databaseId: 125_492_293_728,
        checkSuite: {
            createdAt: '2026-11-02T10:00:00Z',
            app: { slug: 'github-actions' },
            workflowRun: { event: 'pull_request', workflow: { id: 'CI', name: 'CI' } },
        },
    };
    const otherApp: PullRequestCheckFieldsFragment = {
        ...RUN,
        databaseId: 125_492_293_729,
        checkSuite: { createdAt: '2026-11-02T10:00:00Z', app: { slug: 'other' }, workflowRun: null },
    };
    const unknownJob: PullRequestCheckFieldsFragment = { ...actions, databaseId: null };
    const status: PullRequestCheckFieldsFragment = {
        __typename: 'StatusContext',
        id: 'SC_1',
        context: 'deploy/preview',
        state: 'FAILURE',
        targetUrl: null,
        createdAt: '2026-11-02T09:00:00Z',
    };

    expect([actions, otherApp, unknownJob, status].map(context => toItemCheck(context).jobId)).toEqual([
        125_492_293_728,
        null,
        null,
        null,
    ]);
});
