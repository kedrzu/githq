import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import type { ItemCheck } from '@/store/ItemDetailTypes.js';
import { F1_PULL_REQUEST_DETAIL } from '@/testing/sampleItemDetails.js';
import { SAMPLE_NOW } from '@/testing/sampleMyWork.js';

import CheckList from './CheckList.vue';

/** W64's failing commit status from outside Actions: no job to re-run. */
const VERCEL: ItemCheck = {
    id: 'vercel',
    kind: 'status',
    name: 'Vercel',
    workflow: null,
    jobId: null,
    state: 'failing',
    cancelled: false,
    url: 'https://vercel.com/acme/web/deployments/1',
    startedAt: new Date(SAMPLE_NOW - 600_000).toISOString(),
    completedAt: null,
};

/** F1's checks — two Actions jobs failing, one running, six passed — and Vercel failing. */
const CHECKS: readonly ItemCheck[] = [...F1_PULL_REQUEST_DETAIL.checks, VERCEL];

const meta = {
    component: CheckList,
    args: {
        checks: CHECKS,
        checkCount: CHECKS.length,
        moreUrl: 'https://github.com/kedrzu/githq/pull/1/checks',
        now: SAMPLE_NOW,
        requiredIds: ['ci/test (node 20)', 'ci/e2e (chromium)'],
        canRerun: false,
        onRerun: fn(),
    },
    render: args => ({
        components: { CheckList },
        setup: () => ({ args }),
        template: '<div style="width: 512px"><CheckList v-bind="args" /></div>',
    }),
} satisfies Meta<typeof CheckList>;

export default meta;

type Story = StoryObj<typeof meta>;

/** F1, for a user who may not change the repository's runs: no "Re-run job" anywhere. */
export const Failing: Story = {};

/** W64: with write access a failing Actions job offers "Re-run job", seen on the hovered or focused row; Vercel never. */
export const FailingRerunnable: Story = { args: { canRerun: true } };
