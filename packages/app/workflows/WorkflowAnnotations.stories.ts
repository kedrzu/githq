import type { WorkflowJobAnnotation } from '@githq/github/readCheckRunAnnotations.js';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import WorkflowAnnotations from './WorkflowAnnotations.vue';

const FAILED_BUILD: readonly WorkflowJobAnnotation[] = [
    { level: 'failure', title: null, message: 'Process completed with exit code 1.' },
    {
        level: 'warning',
        title: null,
        message:
            'Node.js 16 actions are deprecated. Please update the following actions to use Node.js 20: actions/checkout@v3, actions/setup-node@v3.',
    },
];

const meta = {
    component: WorkflowAnnotations,
    args: { annotations: FAILED_BUILD },
    decorators: [() => ({ template: '<div style="width: 936px"><story /></div>' })],
} satisfies Meta<typeof WorkflowAnnotations>;

export default meta;

type Story = StoryObj<typeof meta>;

/** W58: a failure and a warning above a failed job's log. */
export const FailureAndWarning: Story = {};

/** W57: the only word of why a job GitHub never started failed. */
export const NeverStarted: Story = {
    args: {
        annotations: [
            {
                level: 'failure',
                title: null,
                message: 'The job was not acquired by Runner of type hosted even after multiple attempts',
            },
        ],
    },
};

/** W65: seven, as a test reporter leaves them: three, titles in bold, then "Show 4 more". */
export const Capped: Story = {
    args: {
        annotations: [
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
            {
                level: 'warning',
                title: 'Cache',
                message: `Failed to save: ${'a-very-long-cache-key-'.repeat(8)}`,
            },
        ],
    },
};

/** None: nothing is drawn. */
export const None: Story = { args: { annotations: [] } };
