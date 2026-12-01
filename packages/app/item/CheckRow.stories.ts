import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { fn } from 'storybook/test';

import type { ItemCheck } from '@/store/ItemDetailTypes.js';
import { SAMPLE_NOW } from '@/testing/sampleMyWork.js';

import CheckRow from './CheckRow.vue';

/** ci / test (node 20), failed after 2m 14s: an Actions job. */
const FAILING: ItemCheck = {
    id: 'ci/test (node 20)',
    kind: 'checkRun',
    name: 'test (node 20)',
    workflow: 'ci',
    jobId: 1,
    state: 'failing',
    cancelled: false,
    url: 'https://github.com/acme/web/actions/runs/1/job/1',
    startedAt: new Date(SAMPLE_NOW - 134_000).toISOString(),
    completedAt: new Date(SAMPLE_NOW).toISOString(),
};

const meta = {
    component: CheckRow,
    args: { check: FAILING, now: SAMPLE_NOW, required: false, runsInApp: true, canRerun: true, onRerun: fn() },
    render: args => ({
        components: { CheckRow },
        setup: () => ({ args }),
        template: '<ul style="width: 512px; padding: 0; list-style: none"><CheckRow v-bind="args" /></ul>',
    }),
} satisfies Meta<typeof CheckRow>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A failing Actions job: its run in the app, "Re-run job" at the row's end while hovered or focused. */
export const Failing: Story = {};

/** One the base branch requires. */
export const Required: Story = { args: { required: true } };

/** From outside Actions (Vercel): it leaves the app, ↗, and has no job to re-run. */
export const OutsideActions: Story = {
    args: {
        check: {
            ...FAILING,
            id: 'vercel',
            kind: 'status',
            name: 'Vercel',
            workflow: null,
            jobId: null,
            url: 'https://vercel.com/acme/web/deployments/1',
        },
    },
};

/** Still running, counted to now. */
export const Running: Story = { args: { check: { ...FAILING, state: 'pending', completedAt: null } } };

/** Passed. */
export const Passed: Story = { args: { check: { ...FAILING, state: 'passing' } } };

/** Skipped: its name muted. */
export const Skipped: Story = { args: { check: { ...FAILING, state: 'skipped' } } };

/** GitHub gives no address: no link. */
export const NoAddress: Story = { args: { check: { ...FAILING, url: null } } };
