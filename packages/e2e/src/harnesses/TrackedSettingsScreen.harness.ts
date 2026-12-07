import type { Locator, Page } from '@playwright/test';

import { StackSeparatorsHarness } from './StackSeparators.harness.js';

/**
 * Playwright harness for a tracked repository's or project's settings (`RepositorySettingsView.vue`,
 * `ProjectSettingsView.vue`, T16, T17), under Settings' header.
 */
export class TrackedSettingsScreenHarness {
    readonly page: Page;
    readonly root: Locator;

    constructor(page: Page) {
        this.page = page;
        this.root = page.getByRole('main');
    }

    /** The head's name of the repository (`owner/name`) or project (its title). */
    heading(name: string): Locator {
        return this.root.getByRole('heading', { name, level: 2, exact: true });
    }

    /** The head's way back, named after the section of Settings ("Repositories", "Projects"). */
    backButton(section: 'Projects' | 'Repositories'): Locator {
        return this.root.getByRole('button', { name: section, exact: true });
    }

    /** What the Tracking section says of how it stands ("synced 14s ago · 3 open items in this browser"). */
    get trackingState(): Locator {
        return this.root.getByText(/open\sitems?\sin\sthis\sbrowser/u);
    }

    get untrackButton(): Locator {
        return this.root.getByRole('button', { name: 'Untrack', exact: true });
    }

    /** A repository's Workflow alerts section (actions T16, `WorkflowAlertsBlock.vue`). */
    get workflowAlerts(): Locator {
        return this.root.getByRole('region', { name: 'Workflow alerts', exact: true });
    }

    /** Workflow alerts' switch of the default branch. */
    get defaultBranchSwitch(): Locator {
        return this.workflowAlerts.getByRole('switch', { name: 'Default branch' });
    }

    /** Workflow alerts' add field, which turns into the editor. */
    get addPatternField(): Locator {
        return this.workflowAlerts.locator('#workflow-alerts-add');
    }

    /** A pattern's row in Workflow alerts. */
    pattern(pattern: string): Locator {
        return this.workflowAlerts.locator(`[data-alert-key="pattern:${pattern}"]`);
    }

    /** A repository's Commit email section (`CommitEmailBlock.vue`, T24, T25). */
    get commitEmail(): Locator {
        return this.root.getByRole('region', { name: 'Commit email', exact: true });
    }

    /** Commit email's select of a row: "For all of <owner>" (`owner`) or "For this repository". */
    commitEmailSelect(row: string): Locator {
        const label = row === 'this repository' ? 'For\\s+this\\s+repository' : `For\\s+all\\s+of\\s+${row}`;
        return this.commitEmail.getByRole('button', { name: new RegExp(`^${label}`, 'u') });
    }

    /** Opens `select` and picks the option that starts with `option` (an address, "GitHub default", "Same as …"). */
    async chooseCommitEmail(select: Locator, option: string): Promise<void> {
        await select.click();
        await this.page
            .getByRole('menuitemradio', { name: new RegExp(`^${option.replaceAll(' ', '\\s')}`, 'u') })
            .click();
    }

    /** A repository's Stacked pull requests section (`RepositoryStackTitlesBlock.vue`, T37, T38). */
    get stackTitles(): Locator {
        return this.root.getByRole('region', { name: 'Stacked pull requests', exact: true });
    }

    /** Picks the repository's stack title convention: the one in Settings, or its own (which shows its separators). */
    async chooseStackTitles(option: 'Same as in Settings' | "This repository's own"): Promise<void> {
        await this.stackTitles.getByRole('button', { name: /^For\s+this\s+repository/u }).click();
        await this.page.getByRole('menuitemradio', { name: option, exact: true }).click();
    }

    /** The separators of the repository's own convention, shown while it has one. */
    get stackSeparators(): StackSeparatorsHarness {
        return new StackSeparatorsHarness(this.stackTitles);
    }
}
