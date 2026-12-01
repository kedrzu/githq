import type { WorkflowJobAnnotation } from '@githq/github/readCheckRunAnnotations.js';
import type { GitHubWorkflowRunDetail } from '@githq/github/rest/getWorkflowRun.js';
import type { GitHubWorkflowJob, GitHubWorkflowStep } from '@githq/github/rest/listRunJobs.js';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import { SAMPLE_PASSED_JOBS, SAMPLE_PASSED_RUN } from '@/testing/samplePassedRun.js';
import { SAMPLE_WORKFLOWS_NOW } from '@/testing/sampleWorkflows.js';
import { PHONE_TYPOGRAPHY } from '@/typography/TypographyStore.js';

import { buildWorkflowRun, getWorkflowLogPane } from './buildWorkflowRun.js';
import type { BuildWorkflowRunParams } from './buildWorkflowRun.js';
import { parseJobLog } from './utils/parseJobLog.js';
import type { WorkflowLogState } from './WorkflowRunStore.js';
import WorkflowRunView from './WorkflowRunView.vue';

const MINUTE = 60_000;
const STEP_MS = 10_000;
const DAY = 24 * 60 * MINUTE;

const RUN: GitHubWorkflowRunDetail = {
    id: 4821,
    workflowId: 1,
    runNumber: 4821,
    headBranch: 'main',
    event: 'push',
    status: 'completed',
    conclusion: 'failure',
    createdAt: ago(14 * MINUTE),
    runStartedAt: ago(14 * MINUTE),
    updatedAt: ago(14 * MINUTE - 192_000),
    htmlUrl: 'https://github.com/fitloop/webapp/actions/runs/4821',
    headSha: '4f1c9e2a6b7d8e9f0a1b2c3d4e5f60718293a4b5',
    displayTitle: 'Move design tokens into the ui package',
    workflowName: 'Deploy',
    headCommitMessage: 'Move design tokens into the ui package\n\nAnd the rest.',
    path: '.github/workflows/deploy.yml',
    pullRequests: [],
    runAttempt: 1,
    actor: { login: 'kedrzu', avatarUrl: 'https://avatars.githubusercontent.com/u/1?v=4' },
};

const BUILD_STEPS = [
    step(1, 'Set up job', 'success'),
    step(2, 'Checkout', 'success'),
    step(3, 'Run bun run build', 'failure'),
    step(4, 'Upload artifact', 'skipped'),
    step(5, 'Complete job', 'success'),
];

const JOBS = [
    job(101, 'lint', 'success'),
    job(102, 'deploy', 'skipped'),
    job(103, 'build', 'failure', BUILD_STEPS),
    job(104, 'typecheck', 'success', [step(1, 'Set up job', 'success')]),
];

const RUNNING_RUN: GitHubWorkflowRunDetail = { ...RUN, status: 'in_progress', conclusion: null };

const LOG_TEXT = [
    `${stepStart(1)} Runner image`,
    `${stepStart(2)} Fetching`,
    `${stepStart(3)} ##[group]Run bun run build`,
    `${stepStart(3)} <b>building</b> the bundle`,
    `${stepStart(3)} ##[error]Process completed with exit code 1.`,
].join('\n');

const meta = {
    component: WorkflowRunView,
    args: {
        ...viewOf({}, () => ({ status: 'ready', log: parseJobLog(LOG_TEXT, BUILD_STEPS) })),
        arrangement: 'page',
        lineAddress: null,
        workflowPage: '/fitloop/webapp/actions/workflows/deploy.yml',
        canChangeRuns: true,
        onRerun: fn(),
        onRerunAll: fn(),
        onCancel: fn(),
        onSelectJob: fn(),
        onRetry: fn(),
        onOpenOnGitHub: fn(),
        onClose: fn(),
        onArrange: fn(),
        onRerunJob: fn(),
    },
    decorators: [() => ({ template: '<div style="height: 700px"><story /></div>' })],
} satisfies Meta<typeof WorkflowRunView>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * W4a, W66: failed first; the failed job selected, its steps shown, its log in the pane, opened at its error. The run's
 * column: its head, its facts, "Re-run failed jobs" for a user with write access, the jobs.
 */
export const Failed: Story = {};

/** W62: the same run for a user who can't change the repository's runs: no actions, the jobs right after the facts. */
export const NoAccess: Story = { args: { canRerun: false, canChangeRuns: false } };

/** W67: a pull request's run githq holds the pull request of, in the panel: its title, the pull request, the branch pair. */
export const PullRequest: Story = {
    args: {
        ...viewOf(
            {
                run: {
                    run: {
                        ...RUN,
                        event: 'pull_request',
                        headBranch: 'sofiab/tokens',
                        displayTitle: 'Tokens in ui',
                        pullRequests: [{ number: 482, headRef: 'sofiab/tokens', baseRef: 'main' }],
                        runAttempt: 2,
                    },
                    status: 'ready',
                    httpStatus: null,
                },
            },
            () => ({ status: 'ready', log: parseJobLog(LOG_TEXT, BUILD_STEPS) }),
        ),
        arrangement: 'panel',
        pullRequestTitle: 'Move design tokens into the ui package',
        backToWorkflow: true,
    },
    decorators: [() => ({ template: '<div style="width: 1300px"><story /></div>' })],
};

/** In the panel beside a repository's Workflows section, as narrow as it opens: the box fills it, no edges to drag. */
export const InPanel: Story = {
    args: { arrangement: 'panel', workflowPage: '/fitloop/webapp/actions/workflows/deploy.yml', backToWorkflow: true },
    decorators: [() => ({ template: '<div style="width: 480px"><story /></div>' })],
};

/** The address names another job: it is selected, with its steps. */
export const OtherJob: Story = {
    args: viewOf({ jobId: 104 }, () => ({ status: 'ready', log: parseJobLog(LOG_TEXT, JOBS[3]?.steps ?? []) })),
};

/** W4e: what is known is there; the jobs and the log wait in place. */
export const JobsLoading: Story = {
    args: viewOf({ jobs: { jobs: [], status: 'loading', httpStatus: null, checkedAt: null } }, () => ({
        status: 'loading',
    })),
};

/** W4e, a moment later: the jobs are in, the log still on its way. */
export const LogLoading: Story = { args: viewOf({}, () => ({ status: 'loading' })) };

/** A deep link with nothing known yet: placeholders, no spinner. */
export const NothingKnown: Story = {
    args: viewOf(
        {
            run: { run: null, status: 'loading', httpStatus: null },
            jobs: { jobs: [], status: 'loading', httpStatus: null, checkedAt: null },
        },
        () => ({ status: 'loading' }),
    ),
};

/** W4f: a failed run with no jobs. */
export const InvalidFile: Story = {
    args: {
        ...viewOf({ jobs: { jobs: [], status: 'ready', httpStatus: null, checkedAt: null } }, () => ({
            status: 'loading',
        })),
        workflowPath: '.github/workflows/deploy.yml',
    },
};

/** W4g: past retention, the jobs and steps still there. */
export const LogGone: Story = {
    args: viewOf({ run: { run: { ...RUN, createdAt: ago(98 * DAY) }, status: 'ready', httpStatus: null } }, () => ({
        status: 'gone',
    })),
};

/** W4i: one job's log failed, with GitHub's real status; Enter tries again. */
export const LogFailed: Story = { args: viewOf({}, () => ({ status: 'failed', httpStatus: 502 })) };

/** W4i with no answer at all. */
export const LogNoAnswer: Story = { args: viewOf({}, () => ({ status: 'failed', httpStatus: null })) };

/** A log past what the desktop app reads at most: nothing to try again. */
export const LogTooLarge: Story = { args: viewOf({}, () => ({ status: 'tooLarge' })) };

/** A log the desktop app turned down: Enter tries again. */
export const LogRefused: Story = { args: viewOf({}, () => ({ status: 'refused' })) };

/** W4j: the run still going, its running job opened, no log read for it. */
export const Running: Story = {
    args: {
        ...viewOf(
            {
                jobId: 105,
                run: { run: RUNNING_RUN, status: 'ready', httpStatus: null },
                jobs: {
                    jobs: [
                        job(101, 'lint', 'success'),
                        job(105, 'build', null, [step(1, 'Set up job', 'success'), step(2, 'Run bun run build', null)]),
                        job(106, 'deploy', null, [], 'queued'),
                    ],
                    status: 'ready',
                    httpStatus: null,
                    checkedAt: null,
                },
            },
            () => ({ status: 'loading' }),
        ),
    },
};

/** A run tried again: the facts say which attempt. */
export const SecondAttempt: Story = {
    args: viewOf({ run: { run: { ...RUN, runAttempt: 2 }, status: 'ready', httpStatus: null } }, () => ({
        status: 'ready',
        log: parseJobLog(LOG_TEXT, BUILD_STEPS),
    })),
};

/** A run that passed, at its job's address: the job selected, its log, no error; "Re-run all jobs" alone. */
export const Passed: Story = {
    args: {
        ...viewOf(
            {
                jobId: 101,
                run: { run: { ...RUN, conclusion: 'success' }, status: 'ready', httpStatus: null },
                jobs: { jobs: [job(101, 'lint', 'success')], status: 'ready', httpStatus: null, checkedAt: null },
            },
            () => ({ status: 'ready', log: parseJobLog('2026-11-02T11:46:01.0000000Z All good', []) }),
        ),
    },
};

/** W34: a run opened with nothing failed, at its overview: the jobs with a cursor, the overview, the key bar. */
export const Overview: Story = {
    args: {
        ...viewOf(
            {
                run: { run: SAMPLE_PASSED_RUN, status: 'ready', httpStatus: null },
                jobs: { jobs: SAMPLE_PASSED_JOBS, status: 'ready', httpStatus: null, checkedAt: null },
                overview: true,
            },
            () => ({ status: 'loading' }),
        ),
        runId: SAMPLE_PASSED_RUN.id,
        workflowPage: '/fitloop/webapp/actions/workflows/deploy.yml',
        backToWorkflow: true,
    },
};

/** W58: the failed job's failure and warning above its log, "Re-run job" in the log's toolbar. */
export const Annotated: Story = {
    args: viewOf({}, () => ({ status: 'ready', log: parseJobLog(LOG_TEXT, BUILD_STEPS) }), [
        { level: 'failure', title: null, message: 'Process completed with exit code 1.' },
        {
            level: 'warning',
            title: null,
            message:
                'Node.js 16 actions are deprecated. Please update the following actions to use Node.js 20: actions/checkout@v3, actions/setup-node@v3.',
        },
    ]),
};

/** W65: seven annotations, as a test reporter leaves them: three, titles in bold, then "Show 4 more". */
export const ManyAnnotations: Story = {
    args: viewOf({}, () => ({ status: 'ready', log: parseJobLog(LOG_TEXT, BUILD_STEPS) }), [
        {
            level: 'failure',
            title: 'Run summary › opens the run at its failed job',
            message:
                'expect(received).toBe(expected). Expected: "bundle", received: "verify". at src/run/RunPage.test.ts:42:18',
        },
        {
            level: 'failure',
            title: 'Run summary › counts a job GitHub never started as failed',
            message: 'Timed out in 5000 ms waiting for the jobs column to settle.',
        },
        { level: 'failure', title: null, message: 'Process completed with exit code 1.' },
        { level: 'failure', title: 'Run strip › marks a cancelled job', message: 'Snapshot mismatch.' },
        { level: 'failure', title: null, message: 'Test failed: renders the run summary' },
        { level: 'warning', title: null, message: 'Node.js 16 actions are deprecated.' },
        { level: 'warning', title: 'Cache', message: 'Failed to save the cache.' },
    ]),
};

/**
 * W57: a job GitHub never started in a run that failed, in the panel: cancelled on macos-latest with no steps, the
 * failure annotation its only word of why; "Re-run job" beside "Open on GitHub".
 */
export const NeverStarted: Story = {
    args: {
        ...viewOf(
            {
                jobs: {
                    jobs: [
                        job(111, 'verify', 'success'),
                        job(112, 'sidecar', 'success'),
                        { ...job(113, 'bundle', 'cancelled'), labels: ['macos-latest'] },
                    ],
                    status: 'ready',
                    httpStatus: null,
                    checkedAt: null,
                },
            },
            () => ({ status: 'loading' }),
            [
                {
                    level: 'failure',
                    title: null,
                    message: 'The job was not acquired by Runner of type hosted even after multiple attempts',
                },
            ],
        ),
        arrangement: 'panel',
    },
    decorators: [() => ({ template: '<div style="width: 1300px"><story /></div>' })],
};

/** A skipped job never started: its pane says so. */
export const JobSkipped: Story = { args: viewOf({ jobId: 102 }, () => ({ status: 'loading' })) };

/** Cancelled before it started, as fail-fast does: no steps, and no log to read. */
export const JobCancelled: Story = {
    args: viewOf(
        {
            jobs: {
                jobs: [job(103, 'build', 'failure', BUILD_STEPS), job(107, 'test (macos)', 'cancelled')],
                status: 'ready',
                httpStatus: null,
                checkedAt: null,
            },
            jobId: 107,
        },
        () => ({ status: 'loading' }),
    ),
};

/** GitHub has no such run, or won't show it. */
export const RunGone: Story = {
    args: viewOf({ run: { run: null, status: 'gone', httpStatus: null } }, () => ({ status: 'loading' })),
};

/** The run failed to read with nothing known of it. */
export const RunFailed: Story = {
    args: viewOf({ run: { run: null, status: 'failed', httpStatus: 500 } }, () => ({ status: 'loading' })),
};

/** The jobs failed to read; what is known of the run stays. */
export const JobsFailed: Story = {
    args: viewOf({ jobs: { jobs: [], status: 'failed', httpStatus: 503, checkedAt: null } }, () => ({
        status: 'loading',
    })),
};

/** The run going, no job started yet. */
export const NoJobYet: Story = {
    args: viewOf(
        {
            run: { run: { ...RUNNING_RUN, status: 'queued' }, status: 'ready', httpStatus: null },
            jobs: { jobs: [], status: 'ready', httpStatus: null, checkedAt: null },
        },
        () => ({ status: 'loading' }),
    ),
};

function viewOf(
    params: Partial<BuildWorkflowRunParams>,
    readLog: () => WorkflowLogState,
    annotations: readonly WorkflowJobAnnotation[] = [],
) {
    const model = buildWorkflowRun({
        run: { run: RUN, status: 'ready', httpStatus: null },
        jobs: { jobs: JOBS, status: 'ready', httpStatus: null, checkedAt: null },
        jobId: null,
        shownJobId: null,
        overview: false,
        ...params,
    });
    return {
        nameWithOwner: 'fitloop/webapp',
        runId: RUN.id,
        model,
        logPane: getWorkflowLogPane({
            job: model.body.kind === 'jobs' ? model.selectedJob : null,
            readLog,
            readAnnotations: () => annotations,
            now: SAMPLE_WORKFLOWS_NOW,
        }),
        gitRef: { name: 'main', kind: 'branch' } as const,
        // As `canRerunFailedJobs` has it for a user with write access.
        canRerun: model.rerunnableJobs.length > 0,
        // The run's own, as `OpenedWorkflowRun` passes it.
        workflowPath: model.run?.path ?? null,
        now: SAMPLE_WORKFLOWS_NOW,
        // What the styles fall back to, which a story draws in: no shell sets the custom properties.
        codeTypography: PHONE_TYPOGRAPHY.code,
    };
}

/** When step `number` started: they run one after the other, so a log's lines tell which they belong to. */
function stepStart(number: number) {
    return ago(14 * MINUTE - number * STEP_MS);
}

function ago(ms: number) {
    return new Date(SAMPLE_WORKFLOWS_NOW - ms).toISOString();
}

function job(
    id: number,
    name: string,
    conclusion: string | null,
    steps: readonly GitHubWorkflowStep[] = [],
    status = conclusion === null ? 'in_progress' : 'completed',
): GitHubWorkflowJob {
    return {
        id,
        nodeId: `CR_${id}`,
        name,
        status,
        conclusion,
        startedAt: conclusion === null && status !== 'in_progress' ? null : ago(14 * MINUTE),
        completedAt: conclusion === null ? null : ago(14 * MINUTE - 151_000),
        steps,
        labels: ['ubuntu-latest'],
    };
}

function step(number: number, name: string, conclusion: string | null): GitHubWorkflowStep {
    return {
        name,
        number,
        status: conclusion === null ? 'in_progress' : 'completed',
        conclusion,
        startedAt: stepStart(number),
        completedAt: conclusion === null ? null : ago(14 * MINUTE - number * STEP_MS - 3000),
    };
}
