import type { Meta, StoryObj } from '@storybook/vue3-vite';

import { SAMPLE_PASSED_RUN } from '@/testing/samplePassedRun.js';

import WorkflowRunFacts from './WorkflowRunFacts.vue';

const PULL_REQUEST_RUN = {
    ...SAMPLE_PASSED_RUN,
    event: 'pull_request',
    headBranch: 'sofiab/tokens',
    pullRequests: [{ number: 482, headRef: 'sofiab/tokens', baseRef: 'main' }],
    runAttempt: 2,
    actor: { login: 'sofiab', avatarUrl: 'https://avatars.githubusercontent.com/u/3?v=4' },
};

const meta = {
    component: WorkflowRunFacts,
    args: {
        nameWithOwner: 'fitloop/webapp',
        run: SAMPLE_PASSED_RUN,
        gitRef: { name: 'main', kind: 'branch' },
        workflowPath: '.github/workflows/deploy.yml',
        workflowPage: '/fitloop/webapp/actions/workflows/deploy.yml',
        pullRequestTitle: null,
    },
    decorators: [() => ({ template: '<div style="width: 380px"><story /></div>' })],
} satisfies Meta<typeof WorkflowRunFacts>;

export default meta;

type Story = StoryObj<typeof meta>;

/** W66: a push to a branch, on the first attempt. */
export const Push: Story = {};

/** W67: a pull request githq holds — its number and title, the branch pair — on the second attempt. */
export const PullRequest: Story = {
    args: {
        run: PULL_REQUEST_RUN,
        gitRef: { name: 'sofiab/tokens', kind: 'branch' },
        pullRequestTitle: 'Move design tokens into the ui package',
    },
};

/** A pull request githq doesn't hold: its number alone. */
export const PullRequestNotHeld: Story = {
    args: { run: PULL_REQUEST_RUN, gitRef: { name: 'sofiab/tokens', kind: 'branch' } },
};

/** On a tag. */
export const Tag: Story = { args: { gitRef: { name: 'v2.4.0', kind: 'tag' } } };

/** The workflow not known yet: its name without a link, its file from the run. */
export const WorkflowNotKnown: Story = { args: { workflowPage: null } };

/** A run GitHub names no ref and no actor for, its workflow file unknown. */
export const Sparse: Story = {
    args: { run: { ...SAMPLE_PASSED_RUN, actor: null }, gitRef: null, workflowPath: null },
};
