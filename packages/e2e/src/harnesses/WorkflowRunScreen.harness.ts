import type { Locator, Page } from '@playwright/test';

/**
 * Playwright harness for a workflow's run (`WorkflowRunView.vue`, actions W4a, W66) on its own page, at
 * `/owner/name/actions/runs/123`, or in the panel beside the Workflows section (`?pane=run&run=…`): which run it is, its
 * column — the head, the facts, the actions, the jobs and steps — and the log's pane with the job's annotations.
 */
export class WorkflowRunScreenHarness {
    readonly page: Page;
    readonly root: Locator;

    constructor(page: Page) {
        this.page = page;
        this.root = page
            .getByRole('main')
            .getByRole('article')
            .or(page.getByRole('complementary', { name: 'Opened item' }).getByRole('article'));
    }

    /** The run, named as its workflow and number: "Deploy #12". */
    named(name: string): Locator {
        return this.root.and(this.page.getByRole('article', { name, exact: true }));
    }

    /** "Open full screen" (`⇧Enter`), in the panel. */
    get openFullScreen(): Locator {
        return this.root.getByRole('button', { name: 'Open full screen', exact: true });
    }

    /** "Back to the panel" (also in ⌘K), on the run's page while the panel fits. */
    get backToPanel(): Locator {
        return this.root.getByRole('button', { name: 'Back to the panel', exact: true });
    }

    /** What the run is: its title, workflow and number, its state and how long it took. */
    get head(): Locator {
        return this.root.getByTestId('workflow-run-head');
    }

    /** What it ran and why: its workflow, event, branch, pull request, commit, who started it, the attempt. */
    get facts(): Locator {
        return this.root.getByTestId('workflow-run-facts');
    }

    /** The Pull request fact's link, `#N` and the title githq holds: it opens the pull request in githq. */
    get pullRequest(): Locator {
        return this.root.getByTestId('workflow-run-pull-request');
    }

    /** The run's actions under its facts — "Re-run failed jobs", "Re-run all jobs" or "Cancel run" — if offered. */
    get actions(): Locator {
        return this.root.getByRole('group', { name: 'Run actions', exact: true });
    }

    /** The run action named `name`, in the actions under the facts. */
    action(name: 'Re-run failed jobs' | 'Re-run all jobs' | 'Cancel run'): Locator {
        return this.actions.getByRole('button', { name, exact: true });
    }

    /** The run's overview, where a run with nothing failed opens (W34). */
    get overview(): Locator {
        return this.root.getByTestId('workflow-run-overview');
    }

    /** The jobs, in the order shown. */
    get jobs(): Locator {
        return this.root.getByTestId('workflow-job');
    }

    /** A job's button, by its name. */
    job(name: string): Locator {
        return this.jobs.filter({ hasText: name });
    }

    /** What stands in for the jobs while they are read. */
    get jobsPlaceholder(): Locator {
        return this.root.getByTestId('workflow-jobs-placeholder');
    }

    /** The selected job's steps. */
    get steps(): Locator {
        return this.root.getByTestId('workflow-step');
    }

    /** The button a running job's pane offers to follow it on GitHub. */
    get watchOnGitHub(): Locator {
        return this.root.getByRole('button', { name: /Watch on GitHub/u });
    }

    /** The selected job's failures and warnings, above its log or what stands in for it. */
    get annotations(): Locator {
        return this.root.getByTestId('workflow-annotation');
    }

    /** "Re-run job" in the selected job's pane, if offered. */
    get rerunJob(): Locator {
        return this.root.getByTestId('workflow-log-rerun-job');
    }

    /** The scrolling log; none while something stands in for it. */
    get log(): Locator {
        return this.root.getByTestId('workflow-job-log');
    }

    /** What stands in for the log while it is read. */
    get logPlaceholder(): Locator {
        return this.root.getByTestId('workflow-log-placeholder');
    }

    /** The lines of the log in view: not its steps' heads, nor its folded steps' lines. */
    get logLines(): Locator {
        return this.log.getByTestId('workflow-log-line');
    }

    /** The text of those lines, without their numbers. */
    get logTexts(): Locator {
        return this.log.getByTestId('workflow-log-text');
    }

    /** The line the cursor is on, while it isn't folded away. */
    get cursorLine(): Locator {
        return this.logLines.and(this.root.locator('[aria-current="true"]'));
    }

    /** A step's head in the log, by its name. */
    logStep(name: string): Locator {
        return this.log.getByTestId('workflow-log-step').filter({ hasText: name }).getByRole('button');
    }

    /** "Error 1 of 2", or that there is no marker. */
    get logErrors(): Locator {
        return this.root.getByTestId('workflow-log-errors');
    }

    /** The search bar, in the toolbar's place while a search is open. */
    get search(): Locator {
        return this.root.getByTestId('workflow-log-search');
    }

    /** The search bar's field. */
    get searchField(): Locator {
        return this.root.getByTestId('workflow-log-search-field');
    }

    /** "3 of 12", or among only the matches "12 lines". */
    get searchPosition(): Locator {
        return this.root.getByTestId('workflow-log-search-position');
    }

    /** A search's count on the selected job. */
    get jobMatches(): Locator {
        return this.root.getByTestId('workflow-job-matches');
    }

    /** A search's counts on the selected job's steps. */
    get stepMatches(): Locator {
        return this.root.getByTestId('workflow-step-matches');
    }

    /** The rows standing for lines left out among only a search's matches. */
    get logGaps(): Locator {
        return this.log.getByTestId('workflow-log-gap');
    }

    /** The heading of what stands in for the log or for the columns. */
    message(name: string): Locator {
        return this.root.getByRole('heading', { name, level: 2 });
    }
}
