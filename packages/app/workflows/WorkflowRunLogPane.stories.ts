import type { WorkflowJobAnnotation } from '@githq/github/readCheckRunAnnotations.js';
import type { GitHubWorkflowJob, GitHubWorkflowStep } from '@githq/github/rest/listRunJobs.js';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import { SAMPLE_WORKFLOWS_NOW } from '@/testing/sampleWorkflows.js';
import { PHONE_TYPOGRAPHY } from '@/typography/TypographyStore.js';

import { parseJobLog } from './utils/parseJobLog.js';
import WorkflowRunLogPane from './WorkflowRunLogPane.vue';

const MINUTE = 60_000;
const STEP_MS = 10_000;
const DAY = 24 * 60 * MINUTE;

const BUILD_STEPS = [
    step(1, 'Set up job', 'success'),
    step(2, 'Run bun run build', 'failure'),
    step(3, 'Complete job', 'success'),
];

const BUILD_JOB = job(103, 'build', 'failure', BUILD_STEPS);

const LOG_TEXT = [
    `${stepStart(1)} Runner image`,
    `${stepStart(2)} ##[group]Run bun run build`,
    `${stepStart(2)} building the bundle`,
    `${stepStart(2)} ##[error]Process completed with exit code 1.`,
    `${stepStart(3)} Bye`,
].join('\n');

const BUILD_ANNOTATIONS: readonly WorkflowJobAnnotation[] = [
    { level: 'failure', title: null, message: 'Process completed with exit code 1.' },
    {
        level: 'warning',
        title: null,
        message:
            'Node.js 16 actions are deprecated. Please update the following actions to use Node.js 20: actions/checkout@v3, actions/setup-node@v3.',
    },
];

const meta = {
    component: WorkflowRunLogPane,
    args: {
        pane: { kind: 'ready', job: BUILD_JOB, log: parseJobLog(LOG_TEXT, BUILD_STEPS), annotations: [] },
        nameWithOwner: 'fitloop/webapp',
        runId: 4821,
        lineAddress: null,
        runCreatedAt: ago(14 * MINUTE),
        now: SAMPLE_WORKFLOWS_NOW,
        // What the styles fall back to, which a story draws in: no shell sets the custom properties.
        codeTypography: PHONE_TYPOGRAPHY.code,
        onOpenOnGitHub: fn(),
        onRetry: fn(),
        onRerunJob: fn(),
    },
    decorators: [() => ({ template: '<div style="display: flex; height: 500px; width: 900px"><story /></div>' })],
} satisfies Meta<typeof WorkflowRunLogPane>;

export default meta;

type Story = StoryObj<typeof meta>;

/** W4a: the job's log, with the keys it answers to along the bottom. */
export const Ready: Story = {};

/**
 * W58: a job that ran and failed, for a user who may change the repository's runs: its failure and warning above the
 * log, "Re-run job" after its size.
 */
export const Annotated: Story = {
    args: {
        pane: {
            kind: 'ready',
            job: BUILD_JOB,
            log: parseJobLog(LOG_TEXT, BUILD_STEPS),
            annotations: BUILD_ANNOTATIONS,
        },
        canRerunJob: true,
    },
};

/** W65: seven annotations, failures first: three, then "Show 4 more". */
export const ManyAnnotations: Story = {
    args: {
        pane: {
            kind: 'ready',
            job: BUILD_JOB,
            log: parseJobLog(LOG_TEXT, BUILD_STEPS),
            annotations: [
                {
                    level: 'failure',
                    title: 'Run summary › opens the run at its failed job',
                    message: 'Expected "bundle".',
                },
                {
                    level: 'failure',
                    title: 'Run summary › counts a never started job',
                    message: 'Timed out in 5000 ms.',
                },
                { level: 'failure', title: null, message: 'Process completed with exit code 1.' },
                { level: 'failure', title: 'Run strip › marks a cancelled job', message: 'Snapshot mismatch.' },
                { level: 'failure', title: null, message: 'Test failed: renders the run summary' },
                ...BUILD_ANNOTATIONS.slice(1),
                { level: 'warning', title: 'Cache', message: 'Failed to save the cache.' },
            ],
        },
        canRerunJob: true,
    },
};

/**
 * W57: a job GitHub never started, cancelled on macos-latest, the failure annotation its only word of why; "Re-run job"
 * beside "Open on GitHub".
 */
export const NeverStartedWithReason: Story = {
    args: {
        pane: {
            kind: 'neverRan',
            job: { ...job(108, 'bundle', 'cancelled'), labels: ['macos-latest'] },
            annotations: [
                {
                    level: 'failure',
                    title: null,
                    message: 'The job was not acquired by Runner of type hosted even after multiple attempts',
                },
            ],
        },
        canRerunJob: true,
    },
};

/** W4h: no error marker: the keys say nothing of errors. */
export const ReadyNoMarker: Story = {
    args: {
        pane: {
            kind: 'ready',
            job: BUILD_JOB,
            log: parseJobLog(
                [`${stepStart(1)} Runner image`, `${stepStart(2)} building the bundle`].join('\n'),
                BUILD_STEPS,
            ),
            annotations: [],
        },
    },
};

/** W4e: no job known yet: placeholder lines. */
export const LoadingNoJob: Story = { args: { pane: { kind: 'loading', job: null, annotations: [] } } };

/** W4e: the job known, its log on the way. */
export const Loading: Story = { args: { pane: { kind: 'loading', job: BUILD_JOB, annotations: [] } } };

/** W4j: the job still running: its log lands here by itself. */
export const Running: Story = {
    args: { pane: { kind: 'running', job: job(105, 'build', null), annotations: [] } },
};

/** W4j: the job has not started. */
export const Waiting: Story = {
    args: { pane: { kind: 'running', job: job(106, 'deploy', null, [], 'waiting'), annotations: [] } },
};

/** It never ran, so it has no log. */
export const Skipped: Story = {
    args: { pane: { kind: 'neverRan', job: job(102, 'deploy', 'skipped'), annotations: [] } },
};

/** Cancelled before it started: it never ran either. */
export const CancelledBeforeStarting: Story = {
    args: { pane: { kind: 'neverRan', job: job(107, 'test (macos)', 'cancelled'), annotations: [] } },
};

/** W4g: past retention, with the failed step named. */
export const GonePastRetention: Story = {
    args: { pane: { kind: 'gone', job: BUILD_JOB, annotations: [] }, runCreatedAt: ago(98 * DAY) },
};

/** Deleted before the retention is up: a repository can set a shorter one, and no step failed to name. */
export const GoneYoung: Story = {
    args: { pane: { kind: 'gone', job: job(101, 'lint', 'success'), annotations: [] } },
};

/** W4i: the read failed, with GitHub's real answer; Enter tries again. */
export const Failed: Story = {
    args: { pane: { kind: 'failed', job: BUILD_JOB, httpStatus: 502, annotations: [] } },
};

/** W4i with no answer at all. */
export const FailedNoAnswer: Story = {
    args: { pane: { kind: 'failed', job: BUILD_JOB, httpStatus: null, annotations: [] } },
};

/** Past what the desktop app reads at most: trying again would read as much again, so GitHub is the way. */
export const TooLarge: Story = { args: { pane: { kind: 'tooLarge', job: BUILD_JOB, annotations: [] } } };

/** The desktop app turned the log down, GitHub having answered or not. */
export const Refused: Story = { args: { pane: { kind: 'refused', job: BUILD_JOB, annotations: [] } } };

/** W4b: a search open: the keys of searching along the bottom, which ones following where the focus is. */
export const Searching: Story = { args: { query: 'build' } };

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
        startedAt: status === 'waiting' ? null : ago(14 * MINUTE),
        completedAt: conclusion === null ? null : ago(12 * MINUTE),
        steps,
        labels: ['ubuntu-latest'],
    };
}

function step(number: number, name: string, conclusion: string): GitHubWorkflowStep {
    return {
        name,
        number,
        status: 'completed',
        conclusion,
        startedAt: stepStart(number),
        completedAt: ago(14 * MINUTE - number * STEP_MS - 3000),
    };
}
