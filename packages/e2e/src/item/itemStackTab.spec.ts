import { expect, test } from '../fixtures.js';
import { GitHubWorld } from '../github/GitHubWorld.js';
import { SAMPLE_VIEWER } from '../github/sampleViewer.js';
import { CommandMenuHarness } from '../harnesses/CommandMenu.harness.js';
import { ItemViewHarness } from '../harnesses/ItemView.harness.js';
import { openMyWork } from '../myWork/openMyWork.js';

// The command menu's Stack tab on an opened pull request of a stack (⌘J), in the panel and on its own page: the stack's
// pull requests in order, the one opened checked, and ↵ opening the one picked in the same place.

const FIRST = 'Split the rate limiter in two';
const SECOND = 'Move the limits to the config';
const THIRD = 'Document the new limits';
const ALONE = 'Retry a failed sync';

/** Monalisa's stack of three in `acme/api`, asking the viewer's review on its second; and a pull request of hers in no stack, in no search of my work. */
function createWorld() {
    const viewer = SAMPLE_VIEWER.viewer.login;
    const world = new GitHubWorld(viewer);
    world.stack({
        repository: 'acme/api',
        number: 7,
        pullRequests: [
            { number: 201, title: FIRST, author: 'monalisa', minutesAgo: 20 },
            {
                number: 202,
                title: SECOND,
                author: 'monalisa',
                foundBy: ['reviewRequested'],
                reviewRequests: [viewer],
                minutesAgo: 15,
            },
            { number: 203, title: THIRD, author: 'monalisa', minutesAgo: 10 },
        ],
    });
    world.pullRequest({ repository: 'acme/web', number: 9, title: ALONE, author: 'monalisa', minutesAgo: 5 });
    return world;
}

test('in the panel ⌘J opens the menu on the Stack tab of All · Stack, the stack in order and the one opened checked; ↵ opens the next one in the panel', async ({
    page,
    github,
}) => {
    const { myWork } = await openMyWork(page, github, createWorld());
    const item = new ItemViewHarness(page);
    const menu = new CommandMenuHarness(page);

    // The stack's entry expanded, its second pull request opened with Enter.
    await expect(myWork.row(FIRST)).toBeVisible();
    await page.keyboard.press('j');
    await page.keyboard.press('ArrowRight');
    await expect(myWork.row(SECOND)).toBeVisible();
    await page.keyboard.press('j');
    await page.keyboard.press('j');
    await expect(myWork.selectedRow).toContainText(SECOND);
    await page.keyboard.press('Enter');
    await expect(item.title).toHaveText(SECOND);
    await expect(page).toHaveURL('/?pane=issue&issue=acme%7Capi%7C202');

    await page.keyboard.press('ControlOrMeta+j');
    await expect(menu.tabs).toHaveText([/^\s*All\b/u, /^\s*Stack\b/u]);
    await expect(menu.tab('Stack')).toHaveAttribute('aria-selected', 'true');
    await expect(menu.root.getByRole('option')).toHaveText([
        new RegExp(`^${FIRST}.*1\\sof\\s3`, 'u'),
        new RegExp(`^${SECOND}.*2\\sof\\s3`, 'u'),
        new RegExp(`^${THIRD}.*3\\sof\\s3`, 'u'),
    ]);
    await expect(menu.root.getByLabel('current', { exact: true })).toHaveCount(1);
    await expect(menu.option(SECOND).getByLabel('current', { exact: true })).toBeVisible();

    await page.keyboard.press('Enter');
    await expect(menu.root).toBeHidden();
    await expect(page).toHaveURL('/?pane=issue&issue=acme%7Capi%7C203');
    await expect(item.title).toHaveText(THIRD);
});

test('on its own page ⌘J ↵ opens the picked pull request of the stack on its page; a pull request in no stack has no tabs', async ({
    page,
    github,
}) => {
    const { myWork } = await openMyWork(page, github, createWorld());
    const item = new ItemViewHarness(page);
    const menu = new CommandMenuHarness(page);
    await expect(myWork.row(FIRST)).toBeVisible();

    await page.goto('/acme/api/pull/202');
    await expect(item.title).toHaveText(SECOND);
    await page.keyboard.press('ControlOrMeta+j');
    await expect(menu.tab('Stack')).toHaveAttribute('aria-selected', 'true');
    await menu.field.pressSequentially('201');
    await expect(menu.root.getByRole('option')).toHaveText([new RegExp(`^${FIRST}`, 'u')]);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/acme/api/pull/201');
    await expect(item.title).toHaveText(FIRST);

    await page.goto('/acme/web/pull/9');
    await expect(item.title).toHaveText(ALONE);
    await menu.open();
    await expect(menu.chip(/#9\b/u)).toBeVisible();
    await expect(menu.tabs).toHaveCount(0);
});
