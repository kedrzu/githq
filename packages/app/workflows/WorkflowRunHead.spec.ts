import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './WorkflowRunHead.stories.js';

const { Cancelled, Failed, PullRequest, Queued, Running } = composeStories(stories);

const head = page.getByTestId('workflow-run-head');

test('W66: a finished run says how long it took, then when', async () => {
    await Failed.run();

    await expect
        .element(page.getByRole('heading', { name: 'Retry the cache warmup on deploy', level: 1 }))
        .toBeVisible();
    await expect.element(head).toHaveTextContent(/Failed\s*took 3m 54s · \d+m ago/u);
});

test('W60: a re-run going counts from when this attempt started, not when the run was created', async () => {
    await Running.run();

    await expect.element(head).toHaveTextContent(/Running\s*for 1m 04s/u);
});

test('a run not started yet, or one that says nothing, shows GitHub’s word for it', async () => {
    await Queued.run();
    await expect.element(head).toHaveTextContent(/queued\s*\d+m ago/u);

    await Cancelled.run();
    await expect.element(head).toHaveTextContent(/cancelled\s*\d+m ago/u);
});

test('W67: a run from a pull request githq holds takes the pull request’s title', async () => {
    await PullRequest.run();

    await expect
        .element(page.getByRole('heading', { name: 'Move design tokens into the ui package', level: 1 }))
        .toBeVisible();
});
