import type { Meta, StoryObj } from '@storybook/vue3-vite';

import { SAMPLE_PASSED_RUN } from '@/testing/samplePassedRun.js';
import { SAMPLE_WORKFLOWS_NOW } from '@/testing/sampleWorkflows.js';

import WorkflowRunHead from './WorkflowRunHead.vue';

const MINUTE = 60_000;

const meta = {
    component: WorkflowRunHead,
    args: { run: SAMPLE_PASSED_RUN, pullRequestTitle: null, now: SAMPLE_WORKFLOWS_NOW },
    decorators: [() => ({ template: '<div style="width: 380px"><story /></div>' })],
} satisfies Meta<typeof WorkflowRunHead>;

export default meta;

type Story = StoryObj<typeof meta>;

/** W61: how long it took and when. */
export const Passed: Story = {};

/** W66: failed, in red. */
export const Failed: Story = { args: { run: { ...SAMPLE_PASSED_RUN, conclusion: 'failure' } } };

/**
 * W60: a re-run going, in amber, for as long as this attempt has run: the run was created an hour ago, the attempt
 * started a minute ago.
 */
export const Running: Story = {
    args: {
        run: {
            ...SAMPLE_PASSED_RUN,
            status: 'in_progress',
            conclusion: null,
            runAttempt: 2,
            createdAt: ago(60 * MINUTE),
            runStartedAt: ago(64_000),
        },
    },
};

/** Waiting for a runner: its status says so. */
export const Queued: Story = { args: { run: { ...SAMPLE_PASSED_RUN, status: 'queued', conclusion: null } } };

/** A conclusion that says nothing, as GitHub words it. */
export const Cancelled: Story = { args: { run: { ...SAMPLE_PASSED_RUN, conclusion: 'cancelled' } } };

/** W67: from a pull request githq holds, titled as the pull request is. */
export const PullRequest: Story = {
    args: {
        run: { ...SAMPLE_PASSED_RUN, displayTitle: 'Tokens in ui', event: 'pull_request' },
        pullRequestTitle: 'Move design tokens into the ui package',
    },
};

/** A long title wraps. */
export const LongTitle: Story = {
    args: {
        run: {
            ...SAMPLE_PASSED_RUN,
            displayTitle:
                'Bundle the sidecar for macOS arm64 and x86_64 alike, signing both before the notarisation step',
        },
    },
};

/** Nothing known of the run yet: placeholders. */
export const NothingKnown: Story = { args: { run: null } };

function ago(ms: number) {
    return new Date(SAMPLE_WORKFLOWS_NOW - ms).toISOString();
}
