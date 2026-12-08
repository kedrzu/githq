import { expect, test } from '../fixtures.js';
import { GitHubWorld } from '../github/GitHubWorld.js';
import type { GitHubMock } from '../github/GitHubMock.js';
import { SAMPLE_VIEWER } from '../github/sampleViewer.js';
import { CommandMenuHarness } from '../harnesses/CommandMenu.harness.js';
import { ItemViewHarness } from '../harnesses/ItemView.harness.js';
import { ReviewScreenHarness } from '../harnesses/ReviewScreen.harness.js';
import { openMyWork } from '../myWork/openMyWork.js';

import { answerReview } from './answerReview.js';

const FIRST = 'Split the rate limiter in two';
const SECOND = 'Move the limits to the config';
const THIRD = 'Document the new limits';
const NEXT_STACK_FIRST = 'Read the stack of each pull request';
const NEXT_STACK_SECOND = 'Fold a stack into one entry';
/** The stack named by the convention ("Stack — Part"): each pull request shows its own part, the name once. */
const NAMED = 'Rate limits';
/** The own parts of {@link NAMED}'s seven pull requests, #301 to #307. */
const NAMED_PARTS = [
    'Split the limiter',
    'Move the limits to the config',
    'Read the limits per route',
    'Count requests per token',
    'Answer 429 with a retry time',
    'Log the limits hit',
    'Document the limits',
];

/** My work's two stacks, monalisa's first in the list, then the viewer's; and an issue assigned to the viewer at the end of it. */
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
    world.stack({
        repository: 'acme/web',
        number: 1,
        pullRequests: [
            {
                number: 101,
                title: NEXT_STACK_FIRST,
                foundBy: ['authored'],
                minutesAgo: 50,
            },
            { number: 102, title: NEXT_STACK_SECOND, foundBy: ['authored'], minutesAgo: 40 },
        ],
    });
    world.issue({
        repository: 'acme/web',
        number: 50,
        title: 'An issue to step over',
        foundBy: ['assigned'],
        minutesAgo: 5,
    });
    return world;
}

/** A hundred files in each pull request, for its review's left column to have room to scroll. */
function answerFiles(github: GitHubMock) {
    const files = Array.from({ length: 100 }, (_, index) => ({
        path: `src/file${index}.ts`,
        before: `export const value = ${index};\n`,
        after: `export const value = ${index + 1};\n`,
    }));
    for (const [repository, number] of [
        ['acme/api', 201],
        ['acme/api', 202],
        ['acme/api', 203],
        ['acme/web', 101],
        ['acme/web', 102],
    ] as const) {
        answerReview(github, { repository, number, files });
    }
}

/**
 * {@link NAMED}: seven pull requests of monalisa's in `acme/api`, the viewer asked to review the fourth, #304; the last,
 * #307, conflicts with its base — broken, red, as one failing its checks is (the mock answers a pull request failing
 * only its checks `UNSTABLE`, which merges within the rules).
 */
function createNamedStackWorld(parts: readonly string[]) {
    const viewer = SAMPLE_VIEWER.viewer.login;
    const world = new GitHubWorld(viewer);
    world.stack({
        repository: 'acme/api',
        number: 9,
        pullRequests: parts.map((part, index) => ({
            number: 301 + index,
            title: `${NAMED} — ${part}`,
            author: 'monalisa',
            minutesAgo: 70 - index,
            foundBy: index === 3 ? ['reviewRequested'] : [],
            reviewRequests: index === 3 ? [viewer] : [],
            conflicts: index === 6,
        })),
    });
    return world;
}

/** The review of {@link NAMED}'s #304, opened by its address once my work has read the stack; `parts` its own parts. */
async function openNamedStackReview(
    page: Parameters<typeof openMyWork>[0],
    github: GitHubMock,
    parts: readonly string[] = NAMED_PARTS,
) {
    await openMyWork(page, github, createNamedStackWorld(parts));
    const files = [{ path: 'src/limits.ts', before: 'export const limit = 1;\n', after: 'export const limit = 2;\n' }];
    for (let number = 301; number <= 307; number++) {
        answerReview(github, { repository: 'acme/api', number, files });
    }

    await page.goto('/acme/api/pull/304/files');
    const review = new ReviewScreenHarness(page);
    await expect(review.title).toHaveText(parts[3]!);
    await expect(review.fileRow('limits.ts')).toBeVisible();
    return review;
}

/** My work's first stack, read from the list: `D` on its first pull request, what Enter on the collapsed entry opens. */
async function openFirstOfCollapsedStack(page: Parameters<typeof openMyWork>[0], github: GitHubMock) {
    const { myWork } = await openMyWork(page, github, createWorld());
    answerFiles(github);
    await expect(myWork.row(FIRST)).toBeVisible();
    await page.keyboard.press('j');
    await page.keyboard.press('Enter');
    const item = new ItemViewHarness(page);
    await expect(item.title).toHaveText(FIRST);
    await page.keyboard.press('d');
    const review = new ReviewScreenHarness(page);
    await expect(page).toHaveURL('/acme/api/pull/201/files');
    await expect(review.fileRow('file0.ts')).toBeVisible();
    return { review, item };
}

/** My work's first stack's second pull request, its entry expanded in the list, and its review entered with `D`. */
async function openReviewFromList(page: Parameters<typeof openMyWork>[0], github: GitHubMock) {
    const { myWork } = await openMyWork(page, github, createWorld());
    answerFiles(github);
    await expect(myWork.row(FIRST)).toBeVisible();
    await page.keyboard.press('j');
    await page.keyboard.press('ArrowRight');
    await expect(myWork.row(SECOND)).toBeVisible();
    await page.keyboard.press('j');
    await page.keyboard.press('j');
    await expect(myWork.selectedRow).toContainText(SECOND);
    await page.keyboard.press('Enter');
    const item = new ItemViewHarness(page);
    await expect(item.title).toHaveText(SECOND);
    await page.keyboard.press('d');
    const review = new ReviewScreenHarness(page);
    await expect(page).toHaveURL('/acme/api/pull/202/files');
    await expect(review.fileRow('file0.ts')).toBeVisible();
    return { review, item };
}

test('J walks the stack and on into the next one, K walks back, Back returns to where the review was entered, and [ ] stay files', async ({
    page,
    github,
}) => {
    const { review, item } = await openReviewFromList(page, github);
    // In a stack the squares say where it is, not the stepper.
    await expect(review.position).toBeHidden();
    await expect(review.stackSquares).toHaveCount(3);
    await expect(review.currentStackSquare).toHaveAccessibleName(`2: #202 ${SECOND}`);

    await page.keyboard.press(']');
    await expect(review.currentFileRow).toContainText('file1.ts');
    await expect(page).toHaveURL('/acme/api/pull/202/files');

    await page.keyboard.press('j');
    await expect(page).toHaveURL('/acme/api/pull/203/files');
    await expect(review.title).toHaveText(THIRD);
    await expect(review.currentStackSquare).toHaveAccessibleName(`3: #203 ${THIRD}`);
    await expect(review.fileRow('file0.ts')).toBeVisible();

    // The end of a stack is no special case.
    await page.keyboard.press('j');
    await expect(page).toHaveURL('/acme/web/pull/101/files');
    await expect(review.title).toHaveText(NEXT_STACK_FIRST);
    await expect(review.stackSquares).toHaveCount(2);
    await expect(review.currentStackSquare).toHaveAccessibleName(`1: #101 ${NEXT_STACK_FIRST}`);

    // The list's issue after it is stepped over: walking stays in the review.
    await page.keyboard.press('j');
    await expect(page).toHaveURL('/acme/web/pull/102/files');
    await expect(review.currentStackSquare).toHaveAccessibleName(`2: #102 ${NEXT_STACK_SECOND}`);
    await expect(review.nextPullRequestButton).toBeDisabled();

    await page.keyboard.press('k');
    await expect(page).toHaveURL('/acme/web/pull/101/files');
    await page.keyboard.press('k');
    await expect(page).toHaveURL('/acme/api/pull/203/files');
    await expect(review.title).toHaveText(THIRD);

    await review.backButton.click();
    await expect(item.title).toHaveText(SECOND);
    await expect(page).not.toHaveURL(/\/files$/);
});

test('from a collapsed entry J goes through the stack and on into the next entry at its end, K back through it and on to the entry before', async ({
    page,
    github,
}) => {
    const { review } = await openFirstOfCollapsedStack(page, github);
    await expect(review.currentStackSquare).toHaveAccessibleName(`1: #201 ${FIRST}`);

    await page.keyboard.press('j');
    await expect(page).toHaveURL('/acme/api/pull/202/files');
    await expect(review.currentStackSquare).toHaveAccessibleName(`2: #202 ${SECOND}`);
    await page.keyboard.press('j');
    await expect(page).toHaveURL('/acme/api/pull/203/files');
    await expect(review.currentStackSquare).toHaveAccessibleName(`3: #203 ${THIRD}`);

    await page.keyboard.press('j');
    await expect(page).toHaveURL('/acme/web/pull/101/files');
    await expect(review.currentStackSquare).toHaveAccessibleName(`1: #101 ${NEXT_STACK_FIRST}`);
    await page.keyboard.press('j');
    await expect(page).toHaveURL('/acme/web/pull/102/files');

    await page.keyboard.press('k');
    await expect(page).toHaveURL('/acme/web/pull/101/files');
    // Back over the end of a stack it is one step again: the entry before, on what Enter opens.
    await page.keyboard.press('k');
    await expect(page).toHaveURL('/acme/api/pull/201/files');
    await expect(review.currentStackSquare).toHaveAccessibleName(`1: #201 ${FIRST}`);
});

test("a square is a link to its pull request's review, replacing the address; ⌘J lists the stack in order, the current checked, and ↵ opens the one highlighted", async ({
    page,
    github,
}) => {
    const { review, item } = await openReviewFromList(page, github);
    const menu = new CommandMenuHarness(page);

    await expect(review.stackSquare(THIRD)).toHaveAttribute('href', '/acme/api/pull/203/files');
    await review.stackSquare(THIRD).click();
    await expect(page).toHaveURL('/acme/api/pull/203/files');
    await expect(review.title).toHaveText(THIRD);
    await expect(review.currentStackSquare).toHaveAccessibleName(`3: #203 ${THIRD}`);

    await page.keyboard.press('ControlOrMeta+j');
    await expect(menu.tab('Stack')).toHaveAttribute('aria-selected', 'true');
    await expect(menu.root.getByRole('option')).toHaveText([
        new RegExp(`^${FIRST}.*1\\sof\\s3`, 'u'),
        new RegExp(`^${SECOND}.*2\\sof\\s3`, 'u'),
        new RegExp(`^${THIRD}.*3\\sof\\s3`, 'u'),
    ]);
    await expect(menu.root.getByLabel('current', { exact: true })).toHaveCount(1);
    await expect(menu.option(THIRD).getByLabel('current', { exact: true })).toBeVisible();
    // On the last, the one before it is highlighted.
    await page.keyboard.press('Enter');
    await expect(menu.root).toBeHidden();
    await expect(page).toHaveURL('/acme/api/pull/202/files');
    await expect(review.title).toHaveText(SECOND);

    // Each went in place of the one before: Back leaves the review.
    await review.backButton.click();
    await expect(item.title).toHaveText(SECOND);
});

test('⌘K on the review of a pull request of a stack has the tabs All, Files and Stack; Tab and ⇧Tab cycle them keeping the text, which filters each list, and → still enters a level', async ({
    page,
    github,
}) => {
    await openReviewFromList(page, github);
    const menu = new CommandMenuHarness(page);

    await menu.open();
    await expect(menu.tabs).toHaveText([/^\s*All\b/u, /^\s*Files\b/u, /^\s*Stack\b/u]);
    await expect(menu.tab('All')).toHaveAttribute('aria-selected', 'true');

    await menu.field.pressSequentially('file42');
    await page.keyboard.press('Tab');
    await expect(menu.tab('Files')).toHaveAttribute('aria-selected', 'true');
    await expect(menu.field).toHaveValue('file42');
    await expect(menu.root.getByRole('option').first()).toContainText('file42.ts');

    await menu.field.fill('203');
    await page.keyboard.press('Tab');
    await expect(menu.tab('Stack')).toHaveAttribute('aria-selected', 'true');
    await expect(menu.field).toHaveValue('203');
    await expect(menu.root.getByRole('option')).toHaveText([new RegExp(`^${THIRD}`, 'u')]);

    await page.keyboard.press('Shift+Tab');
    await expect(menu.tab('Files')).toHaveAttribute('aria-selected', 'true');
    await expect(menu.field).toHaveValue('203');
    await page.keyboard.press('Shift+Tab');
    await expect(menu.tab('All')).toHaveAttribute('aria-selected', 'true');

    await menu.field.fill('label');
    await page.keyboard.press('ArrowRight');
    await expect(menu.root.getByRole('listbox', { name: 'Add or remove labels' })).toBeVisible();
    await expect(menu.tabs).toHaveCount(0);
});

test('the header names the stack once and the review not at all, shows the place with ⌘J on the title line, and the name opens the Stack tab; the left column holds only the files', async ({
    page,
    github,
}) => {
    const review = await openNamedStackReview(page, github);
    const menu = new CommandMenuHarness(page);

    await expect(review.stackNameButton(NAMED)).toBeVisible();
    await expect(review.header).not.toContainText(/\bReview\b/u);
    // The stack's name once on the whole screen: its pull requests show their own parts.
    await expect.poll(async () => (await page.locator('body').innerText()).split(NAMED).length - 1).toBe(1);

    await expect(review.titleLine.getByRole('list', { name: 'Places in the stack' })).toBeVisible();
    await expect(review.stackSquares).toHaveCount(7);
    await expect(review.currentStackSquare).toHaveAccessibleName(`4: #304 ${NAMED_PARTS[3]}`);
    await expect(review.stackPlace.locator('kbd').last()).toHaveText(/^(Ctrl\+)?J$/u);
    await expect(review.stackPlaceButton).toHaveAttribute('aria-keyshortcuts', /\+J$/u);

    await expect(review.leftColumn.getByRole('list', { name: 'Pull requests of the stack' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'The stack' })).toHaveCount(0);

    await review.stackNameButton(NAMED).click();
    await expect(menu.tab('Stack')).toHaveAttribute('aria-selected', 'true');
    await expect(menu.root.getByRole('option')).toHaveCount(7);
    // #305, the one after it, highlighted.
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/acme/api/pull/305/files');
    await expect(review.currentStackSquare).toHaveAccessibleName(`5: #305 ${NAMED_PARTS[4]}`);
});

test('in a narrow window the place shows only squares around the current one, a chevron at each cut edge, red where a hidden pull request is broken, and a chevron opens the Stack tab', async ({
    page,
    github,
}) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    // A title longer than the line: the place gives way down to the current square alone before the title is cut.
    const long =
        'Count requests per token and per address in a sliding window kept for each route, and say how many are left';
    const review = await openNamedStackReview(page, github, NAMED_PARTS.with(3, long));
    const menu = new CommandMenuHarness(page);

    await expect(review.currentStackSquare).toHaveAccessibleName(`4: #304 ${long}`);
    await expect(review.stackSquares).toHaveText([/^4\b/u]);
    // #307 is broken, behind the chevron after; #301 to #303 before are only waiting.
    await expect(review.stackChevron('after')).toHaveCSS('color', 'rgb(248, 81, 73)');
    await expect(review.stackChevron('before')).toBeVisible();
    await expect(review.stackChevron('before')).not.toHaveCSS('color', 'rgb(248, 81, 73)');

    await review.stackChevron('after').click();
    await expect(menu.tab('Stack')).toHaveAttribute('aria-selected', 'true');
});

test('a stack known only once the files are on screen adds its place to the header and leaves the files where they are', async ({
    page,
    github,
}) => {
    let release = () => {};
    const released = new Promise<void>(resolve => {
        release = resolve;
    });
    await page.route('**/graphql', async route => {
        if (route.request().postData()?.includes('PullRequestStacks')) {
            await released;
        }

        await route.fallback();
    });
    const { myWork } = await openMyWork(page, github, createWorld());
    answerFiles(github);
    await expect(myWork.row(SECOND)).toBeVisible();

    await page.goto('/acme/api/pull/202/files');
    const review = new ReviewScreenHarness(page);
    await expect(review.title).toHaveText(SECOND);
    await expect(review.fileRow('file3.ts')).toBeVisible();
    await expect(review.stackPlaces).toHaveCount(0);
    const before = await review.fileRow('file3.ts').boundingBox();

    release();

    await expect(review.stackSquares).toHaveCount(3);
    expect(await review.fileRow('file3.ts').boundingBox()).toEqual(before);
});

test('opened by its address, a pull request of a stack has no list to walk, J does nothing, and its squares still go to the others', async ({
    page,
    github,
}) => {
    const { myWork } = await openMyWork(page, github, createWorld());
    answerFiles(github);
    await expect(myWork.row(FIRST)).toBeVisible();

    await page.goto('/acme/api/pull/202/files');
    const review = new ReviewScreenHarness(page);
    await expect(review.title).toHaveText(SECOND);
    await expect(review.fileRow('file0.ts')).toBeVisible();
    await expect(review.position).toBeHidden();

    await page.keyboard.press('j');
    await expect(page).toHaveURL('/acme/api/pull/202/files');

    await expect(review.stackSquares).toHaveCount(3);
    await review.stackSquare(THIRD).click();
    await expect(page).toHaveURL('/acme/api/pull/203/files');
});
