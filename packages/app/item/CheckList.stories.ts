import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { ItemCheck } from '@/store/ItemDetailTypes.js';
import { F1_PULL_REQUEST_DETAIL } from '@/testing/sampleItemDetails.js';
import { SAMPLE_NOW } from '@/testing/sampleMyWork.js';

import CheckList from './CheckList.vue';

/** W64's failing commit status from outside Actions: it opens on Vercel, and has no job to re-run. */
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

/** W64's passed status from outside Actions. */
const CODECOV: ItemCheck = {
    ...VERCEL,
    id: 'codecov',
    name: 'Codecov',
    state: 'passing',
    url: 'https://app.codecov.io/gh/acme/web/commit/1',
};

/**
 * W64's checks: F1's — two Actions jobs failing, one running, five passed (its passed Vercel left out) — Vercel failing,
 * Codecov passed and three Actions jobs skipped.
 */
const CHECKS: readonly ItemCheck[] = [
    ...F1_PULL_REQUEST_DETAIL.checks.filter(check => check.name !== 'Vercel'),
    VERCEL,
    CODECOV,
    ...['deploy / production', 'release / publish', 'notify / slack'].map((name): ItemCheck => {
        const [workflow = null, job = name] = name.split(' / ');
        return { ...VERCEL, id: name, kind: 'checkRun', name: job, workflow, jobId: 9, state: 'skipped', url: null };
    }),
];

const meta = {
    component: CheckList,
    args: {
        checks: CHECKS,
        checkCount: CHECKS.length,
        moreUrl: 'https://github.com/kedrzu/githq/pull/1/checks',
        now: SAMPLE_NOW,
        requiredIds: ['ci/test (node 20)'],
        runsInApp: false,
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

/**
 * W64, in a repository not tracked and for a user who may not change its runs: every check opens in a new tab, marked
 * ↗, and none offers "Re-run job".
 */
export const Failing: Story = {};

/**
 * W64, tracked and with write access: an Actions check opens its run in the app, a failing Actions job offers
 * "Re-run job" at its row's end, seen on the hovered or focused row; Vercel and Codecov still leave the app, ↗.
 */
export const FailingRerunnable: Story = { args: { runsInApp: true, canRerun: true } };

/** CH87: the skipped checks unfolded under their fold, indented. */
export const SkippedOpen: Story = {
    args: { runsInApp: true, canRerun: true },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: /3 skipped/ }));
        await expect(canvas.getByText('notify / slack')).toBeVisible();
    },
};

/** GitHub listed fewer than there are: the rest are a link to it. */
export const More: Story = { args: { checkCount: CHECKS.length + 4 } };
