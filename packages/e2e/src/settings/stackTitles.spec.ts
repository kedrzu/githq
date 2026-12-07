import { expect, test } from '../fixtures.js';
import type { GitHubMock } from '../github/GitHubMock.js';
import { RepositoryScreenHarness } from '../harnesses/RepositoryScreen.harness.js';
import { SettingsScreenHarness } from '../harnesses/SettingsScreen.harness.js';
import { TrackedSettingsScreenHarness } from '../harnesses/TrackedSettingsScreen.harness.js';
import { openTrackedWork } from '../tracking/openTrackedWork.js';
import { createSampleTrackedWork, SAMPLE_REPOSITORY } from '../tracking/sampleTrackedWork.js';

import type { Page } from '@playwright/test';

/**
 * The stack's rows while expanded (its name, count and age, then each pull request's title and number) and no separator
 * splits its titles: the stack is named by its first pull request.
 */
const WHOLE_TITLES = [
    /^Billing: Retry failed charges\s*2\s*20m/u,
    /^Billing: Retry failed charges\s*#41/u,
    /^Billing: Email the receipt\s*#42/u,
];

/** The stack's rows while expanded and `:` splits its titles. */
const SPLIT_TITLES = [/^Billing\s*2\s*20m/u, /^Retry failed charges\s*#41/u, /^Email the receipt\s*#42/u];

test('a separator added in Settings › Pull requests re-titles the stacks that use it, without a reload', async ({
    page,
    github,
}) => {
    const { shell, screen } = await openBillingStack(page, github);

    const settings = new SettingsScreenHarness(page);
    await page.keyboard.press(',');
    await expect(settings.heading).toBeVisible();
    await page.keyboard.press('5');
    await expect(page).toHaveURL('/settings?tab=pullRequests');
    await settings.stackSeparators.add(':');

    await shell.tracked(SAMPLE_REPOSITORY).click();
    await expect(page).toHaveURL(`/${SAMPLE_REPOSITORY}/pulls`);
    await expect(screen.rows('No milestone')).toHaveText(SPLIT_TITLES);
});

test("a repository's own separators name its stacks over the ones in Settings, until it follows Settings again", async ({
    page,
    github,
}) => {
    const { shell, screen } = await openBillingStack(page, github);
    const settings = new TrackedSettingsScreenHarness(page);

    const menu = await shell.openTrackedMenu(SAMPLE_REPOSITORY);
    await menu.getByRole('menuitem', { name: 'Settings' }).click();
    await settings.chooseStackTitles("This repository's own");
    await settings.stackSeparators.add(':');
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(`/${SAMPLE_REPOSITORY}/pulls`);
    await expect(screen.rows('No milestone')).toHaveText(SPLIT_TITLES);

    await page.goForward();
    await settings.chooseStackTitles('Same as in Settings');
    await page.keyboard.press('Escape');
    await expect(screen.rows('No milestone')).toHaveText(WHOLE_TITLES);
});

/**
 * Opens the sample's tracked work with, in its repository, a stack of two pull requests titled "Billing: …", then the
 * repository's pull requests with the stack expanded, its titles whole.
 */
async function openBillingStack(page: Page, github: GitHubMock) {
    const { world } = createSampleTrackedWork();
    world.stack({
        repository: SAMPLE_REPOSITORY,
        number: 40,
        pullRequests: [
            { number: 41, title: 'Billing: Retry failed charges', minutesAgo: 30 },
            { number: 42, title: 'Billing: Email the receipt', minutesAgo: 20 },
        ],
    });
    const shell = await openTrackedWork(page, github, world);
    const screen = new RepositoryScreenHarness(page);
    await shell.tracked(SAMPLE_REPOSITORY).click();
    await screen.section('Pull requests').click();
    await screen.row('Billing: Retry failed charges').getByRole('button', { name: 'Expand the stack' }).click();
    await expect(screen.rows('No milestone')).toHaveText(WHOLE_TITLES);
    return { shell, screen };
}
