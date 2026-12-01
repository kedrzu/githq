import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './WorkflowRunFacts.stories.js';

const { PullRequest, PullRequestNotHeld, Push, Tag } = composeStories(stories);

const facts = page.getByTestId('workflow-run-facts');
const pullRequest = page.getByTestId('workflow-run-pull-request');

test('W66: the workflow links to its page, the commit to its page in githq; no pull request, no attempt on the first', async () => {
    await Push.run();

    await expect
        .element(page.getByRole('link', { name: 'Deploy' }))
        .toHaveAttribute('href', '/fitloop/webapp/actions/workflows/deploy.yml');
    await expect.element(facts).toHaveTextContent(/Workflow\s*Deploy\s*deploy\.yml/u);
    await expect
        .element(page.getByRole('link', { name: '9b07d1e' }))
        .toHaveAttribute('href', '/fitloop/webapp/commit/9b07d1e5c2a4f6b8d0e1f2a3b4c5d6e7f8091a2b');
    await expect.element(facts).toHaveTextContent(/Branch\s*main/u);
    await expect.element(facts).not.toHaveTextContent('Pull request');
    await expect.element(facts).not.toHaveTextContent('Attempt');
});

test('W67: the pull request githq holds links to it in githq with its title; the branch pair; the attempt past the first', async () => {
    await PullRequest.run();

    await expect.element(pullRequest).toHaveAttribute('href', '/fitloop/webapp/pull/482');
    await expect.element(pullRequest).toHaveTextContent('#482Move design tokens into the ui package');
    await expect.element(facts).toHaveTextContent(/Branch\s*sofiab\/tokens\s*into\s*main/u);
    await expect.element(facts).toHaveTextContent(/Attempt\s*2/u);
});

test('a pull request githq doesn’t hold is its number alone, still a link to it in githq', async () => {
    await PullRequestNotHeld.run();

    await expect.element(pullRequest).toHaveAttribute('href', '/fitloop/webapp/pull/482');
    await expect.element(pullRequest).toHaveTextContent(/^#482$/u);
});

test('a tag is named one', async () => {
    await Tag.run();

    await expect.element(facts).toHaveTextContent(/Tag\s*v2\.4\.0/u);
});
