import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { matchText } from '@/testing/matchText.js';

import * as stories from './WorkflowRerunToast.stories.js';

const {
    AlreadyRunning,
    CancelAlreadyFinished,
    CheckAlreadyRunning,
    CheckNoPermission,
    CheckUnreachable,
    DisableNoPermission,
    NoPermission,
    OrganizationRestricted,
    ServerError,
    TooOld,
    Unreachable,
} = composeStories(stories);

/** The toast's words, with plain spaces: the translations keep short words with the next one. */
const toastText = () => document.querySelector('[role="region"]')?.textContent?.replaceAll(/\s+/gu, ' ');
const link = (name: string) => page.getByRole('link', { name });

test('W4l: no permission names the repository, says nothing started, leads to GitHub', async () => {
    await NoPermission.run();

    await expect.element(page.getByText(matchText("Deploy #4821 wasn't re-run: no permission"))).toBeVisible();
    expect(toastText()).toContain(
        "GitHub refused it: your role in fitloop/webapp can't run workflows. Nothing was started, and the run is still failed.",
    );
    await expect
        .element(link('Open on GitHub'))
        .toHaveAttribute('href', 'https://github.com/fitloop/webapp/actions/runs/4821');
});

test('W4l: too old says for how long, and how to run it anew', async () => {
    await TooOld.run();

    await expect.element(page.getByText(matchText("Deploy #4821 wasn't re-run: the run is too old"))).toBeVisible();
    expect(toastText()).toContain(
        'GitHub refused it: a run can be re-run for about a month after it ran. Nothing was started. A new commit or a manual run on GitHub starts a new one.',
    );
    await expect.element(link('Open on GitHub')).toBeVisible();
});

test('W4l: already running has nothing to open: the page follows that run', async () => {
    await AlreadyRunning.run();

    await expect.element(page.getByText(matchText("Deploy #4821 wasn't re-run: it's already running"))).toBeVisible();
    expect(toastText()).toContain(
        'GitHub refused it: someone else re-ran it a moment ago. This page now follows that run.',
    );
    await expect.element(link('Open on GitHub')).not.toBeInTheDocument();
});

test('no answer and a failure on GitHub’s side say so, as no refusal', async () => {
    await Unreachable.run();
    await expect
        .element(page.getByText(matchText("Deploy #4821 wasn't re-run: GitHub couldn't be reached")))
        .toBeVisible();
    expect(document.body.textContent).not.toContain('refused');

    await ServerError.run();
    await expect.element(page.getByText(matchText("Deploy #4821 wasn't re-run: GitHub failed"))).toBeVisible();
    expect(toastText()).toContain('GitHub answered 502, a failure on its side rather than a refusal.');
});

test('G5: an organisation that has not approved githq leads to requesting that', async () => {
    await OrganizationRestricted.run();

    await expect.element(link('Request access on GitHub')).toBeVisible();
});

test('a cancel of a run that finished says so, with nothing to open', async () => {
    await CancelAlreadyFinished.run();

    await expect
        .element(page.getByText(matchText("Deploy #4821 wasn't cancelled: it has already finished")))
        .toBeVisible();
    await expect.element(link('Open on GitHub')).not.toBeInTheDocument();
});

test('a workflow not disabled says it stays enabled and leads to the workflow on GitHub', async () => {
    await DisableNoPermission.run();

    await expect.element(page.getByText(matchText("Deploy wasn't disabled: no permission"))).toBeVisible();
    expect(toastText()).toContain(
        "GitHub refused it: your role in fitloop/webapp can't turn workflows on or off. The workflow stays enabled.",
    );
    await expect
        .element(link('Open on GitHub'))
        .toHaveAttribute('href', 'https://github.com/fitloop/webapp/blob/main/.github/workflows/deploy.yml');
});

test("CH86: a commit's check not re-run is named, says the check is still failed, and leads to it on GitHub, with no key", async () => {
    await CheckNoPermission.run();

    await expect.element(page.getByText(matchText("ci / e2e (chromium) wasn't re-run: no permission"))).toBeVisible();
    expect(toastText()).toContain(
        "GitHub refused it: your role in fitloop/webapp can't run workflows. Nothing was started, and the check is still failed.",
    );
    const open = link('Open on GitHub');
    await expect.element(open).toHaveAttribute('href', 'https://github.com/fitloop/webapp/actions/runs/4821/job/9001');
    // `O` on a commit opens the commit, not the check.
    await expect.element(open).not.toHaveAttribute('aria-keyshortcuts');
});

test("a commit's check already running, or not reached, says what the check list shows, not a run's page", async () => {
    await CheckAlreadyRunning.run();
    expect(toastText()).toContain(
        "GitHub refused it: someone else re-ran it a moment ago. The check shows that run once it's read again.",
    );
    expect(toastText()).not.toContain('This page');
    await expect.element(link('Open on GitHub')).toBeVisible();

    await CheckUnreachable.run();
    await expect
        .element(page.getByText(matchText("ci / e2e (chromium) wasn't re-run: GitHub couldn't be reached")))
        .toBeVisible();
    expect(toastText()).toContain("githq couldn't reach GitHub, so the check stays as GitHub last said it.");
});
