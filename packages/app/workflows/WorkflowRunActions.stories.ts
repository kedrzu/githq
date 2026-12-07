import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import WorkflowRunActions from './WorkflowRunActions.vue';

const meta = {
    component: WorkflowRunActions,
    args: {
        canRerun: true,
        canChangeRuns: true,
        finished: true,
        onRerun: fn(),
        onRerunAll: fn(),
        onCancel: fn(),
    },
    decorators: [() => ({ template: '<div style="width: 380px"><story /></div>' })],
} satisfies Meta<typeof WorkflowRunActions>;

export default meta;

type Story = StoryObj<typeof meta>;

/** W66: failed jobs to re-run, all of them in the split button's menu (W59). */
export const Failed: Story = {};

/** W61: finished with nothing failed: "Re-run all jobs" alone. */
export const Passed: Story = { args: { canRerun: false } };

/** W60: going: "Cancel run". */
export const Running: Story = { args: { canRerun: false, finished: false } };

/** W62: no write access, or the repository is archived: nothing. */
export const NoAccess: Story = { args: { canRerun: false, canChangeRuns: false } };
