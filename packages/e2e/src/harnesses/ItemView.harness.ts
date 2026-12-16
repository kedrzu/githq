import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** An item's own property with a picker, by its label. */
export type ItemPropertyName = 'Assignees' | 'Labels' | 'Milestone';

/**
 * Playwright harness for an opened item (`ItemView.vue`, the one on screen — in the panel or on its own page): its header with the item menu, the way through the list and the button to the other arrangement; the map of
 * the stack a pull request is in; its properties, projects and reviewers; its comments and the comment box.
 */
export class ItemViewHarness {
    readonly page: Page;
    readonly root: Locator;

    constructor(page: Page) {
        this.page = page;
        this.root = page.getByRole('article');
    }

    /** The item's title. */
    get title(): Locator {
        return this.root.getByRole('heading', { level: 1 });
    }

    /** Where it is in the list it was opened from: "3 / 8". */
    get position(): Locator {
        return this.root.getByText(/^\d+ \/ \d+$/);
    }

    /**
     * Its content in one column (narrower than 1000px on a page, 1300px in the panel), what scrolls: the summary and
     * then the thread. In two columns it holds only the {@link timeline} and does not scroll: {@link columns} does.
     */
    get content(): Locator {
        return this.root.locator('[data-route-scroll^="item-main:"]');
    }

    /** In two columns, the one scroll of the {@link summary} beside the {@link timeline}, and of the width beside them. */
    get columns(): Locator {
        return this.root.locator('[data-route-scroll^="item-columns:"]');
    }

    /** On a page in two columns, an edge of the centred box the columns stand in, dragged to resize it. */
    pageEdge(side: 'left' | 'right'): Locator {
        const edges = this.root.getByRole('separator', { name: 'Resize the item' });
        return side === 'left' ? edges.first() : edges.last();
    }

    /** On a page in two columns, the centred box the columns stand in: its edges' parent. */
    get pageBox(): Locator {
        return this.pageEdge('left').locator('xpath=..');
    }

    /** Its title, where it stands and its properties: the content's first block, or the left column in two. */
    get summary(): Locator {
        return this.root.locator('[data-item-column="summary"]');
    }

    /** Its description and activity: after the summary, or the right column in two. Never scrolls on its own. */
    get timeline(): Locator {
        return this.root.locator('[data-item-column="timeline"]');
    }

    /** "Previous item" (`K`). */
    get previousButton(): Locator {
        return this.root.getByRole('button', { name: 'Previous item' });
    }

    /** "Next item" (`J`). */
    get nextButton(): Locator {
        return this.root.getByRole('button', { name: 'Next item' });
    }

    /** The item's reference in its header, opening the item menu (M1–M2, `⌘.`). */
    get menuButton(): Locator {
        return this.root.getByRole('button', { name: /^Actions of / });
    }

    /** The line saying why the user can't set labels, assignees and milestone here (K1b). */
    get restrictedNote(): Locator {
        return this.root.getByRole('note');
    }

    /** "Merge pull request" of a pull request's standing (`⇧M`), where the user may merge it; "Merge" where it is narrow. */
    get mergeButton(): Locator {
        return this.root.getByRole('button', { name: /^Merge(?: pull request)?$/u });
    }

    /** A pull request's merge card: its standing, its conditions, its branches and its actions. */
    get mergeCard(): Locator {
        return this.root.getByTestId('pull-request-merge');
    }

    /** The composer at the thread's end: the comment box and its footer's buttons. */
    get composer(): Locator {
        return this.root.getByTestId('item-composer');
    }

    /** "Add to project". */
    get addToProjectButton(): Locator {
        return this.root.getByRole('button', { name: 'Add to project' });
    }

    /**
     * "Request" over a pull request's reviews. It shows once the repository's users are read: only then does `⇧R` open
     * its picker rather than the command menu's "Request review".
     */
    get requestReviewButton(): Locator {
        return this.root.getByRole('button', { name: /^Request(\s|$)/ });
    }

    /** The rows of the map of the stack an opened pull request is in (`StackMap`), first to last. */
    get stackMapRows(): Locator {
        return this.root
            .getByRole('region', { name: 'The stack' })
            .getByRole('list', { name: 'Pull requests of the stack' })
            .getByRole('button');
    }

    /** The map's row of the opened pull request (`aria-current="true"`). */
    get stackMapCurrent(): Locator {
        return this.stackMapRows.and(this.root.locator('[aria-current="true"]'));
    }

    /** The comment box (`R`). */
    get commentBox(): Locator {
        return this.root.getByRole('textbox', { name: 'Comment' });
    }

    /** The line saying why the user can't comment, in place of the comment box. */
    get readOnlyComposer(): Locator {
        // `\s`: short words are held to the next by no-break spaces.
        return this.root.getByText(/so\syou\scan\sread\sit\sbut\snot\scomment|so\sit\stakes\sno\snew\scomments/);
    }

    /** A button of the composer at the thread's end, by its label: "Close issue", "More ways to close", "Comment". */
    composerButton(name: string): Locator {
        return this.root.getByRole('button', { name, exact: true });
    }

    /** "Open full screen" (`⇧Enter`), in the panel. */
    get fullScreenButton(): Locator {
        return this.root.getByRole('button', { name: 'Open full screen', exact: true });
    }

    /** "Back to the panel" (Escape when the page was expanded from the panel), on the item's page. */
    get backToPanelButton(): Locator {
        return this.root.getByRole('button', { name: 'Back to the panel', exact: true });
    }

    /** The value of a property the user may change — a button opening its picker, named "Labels: bug". */
    property(name: ItemPropertyName): Locator {
        return this.root.getByRole('button', { name: new RegExp(`^${name}: `) });
    }

    /** The value of a project field the user may change, named "Status: Todo". */
    projectField(name: string): Locator {
        return this.root.getByRole('button', { name: new RegExp(`^${name}: `) });
    }

    /** The card of the project `title`, by its heading. */
    project(title: string): Locator {
        return this.root.getByRole('heading', { level: 3, name: title });
    }

    /** The state pill under the title, by its text ("Open", "Not planned"). */
    statePill(text: string): Locator {
        return this.title.locator('xpath=following-sibling::p[1]').getByText(text, { exact: true });
    }

    /** The comments of its thread, those shown, oldest first: the entries with a comment's ⋯. */
    get comments(): Locator {
        return this.root
            .getByRole('listitem')
            .filter({ has: this.page.getByRole('button', { name: 'Comment actions' }) });
    }

    /** A code thread's comment holding `text` (`ReviewComment`): a stop of the reading cursor, its meta line on top. */
    codeComment(text: string): Locator {
        return this.root.locator('[data-code-thread] [data-reading-stop]').filter({ hasText: text });
    }

    /** The comment the address's fragment names, marked as the current location (`aria-current="location"`). */
    get linkedComment(): Locator {
        return this.comments.and(this.root.locator('[aria-current="location"]'));
    }

    /**
     * The stop of its thread the reading cursor is on, marked `aria-current="true"` (D44): on its page only; none in the
     * panel. Its key is `data-reading-stop`: `description`, a comment's id, `fold`…
     */
    get readingCursor(): Locator {
        // The innermost of those marked: the stops around it (a comment's code thread, its review) are marked too.
        return this.root.locator(
            '[data-reading-stop][aria-current="true"]:not(:has([data-reading-stop][aria-current="true"]))',
        );
    }

    /** A pull request's check, by its name, in the Checks list under its properties (`PullRequestChecks`). */
    check(name: string): Locator {
        return this.root
            .locator('section')
            .filter({ has: this.page.getByRole('heading', { name: /^Checks/u, level: 2 }) })
            .getByRole('listitem')
            .filter({ hasText: name });
    }

    /** A comment or a reviewer's line holding `text`. */
    entry(text: string): Locator {
        return this.root.getByRole('listitem').filter({ hasText: text });
    }

    /** The line "N new since you looked" standing before what others did since the item was last open here. */
    get newSince(): Locator {
        return this.root.getByRole('listitem').filter({ hasText: /new since you looked/u });
    }

    /** The thread's entry right after `entry`. */
    entryAfter(entry: Locator): Locator {
        return entry.locator('xpath=following-sibling::li[1]');
    }

    /**
     * "Open full screen", returning once the page has taken the panel's place (only the page has "Back to the panel").
     * The panel stays on screen until the page is ready: text typed meanwhile can go into the panel's comment box just
     * as it is replaced, and is lost (#302).
     */
    async openFullScreen(): Promise<void> {
        await this.fullScreenButton.click();
        await expect(this.backToPanelButton).toBeVisible();
    }

    /** Picks `action` ("Edit", "Delete") from the ⋯ menu of the comment holding `text`. */
    async commentAction(text: string, action: string): Promise<void> {
        await this.entry(text).getByRole('button', { name: 'Comment actions' }).click();
        await this.page.getByRole('menuitem', { name: action }).click();
    }

    /** Posts a comment through the comment box: `R`, the text, ⌘↵. */
    async comment(text: string): Promise<void> {
        await this.page.keyboard.press('r');
        await this.commentBox.fill(text);
        await this.commentBox.press('ControlOrMeta+Enter');
    }
}
