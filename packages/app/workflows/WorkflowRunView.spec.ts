import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { matchText } from '@/testing/matchText.js';

import * as stories from './WorkflowRunView.stories.js';

const {
    Annotated,
    Failed,
    InPanel,
    InvalidFile,
    JobCancelled,
    JobSkipped,
    JobsFailed,
    JobsLoading,
    LogFailed,
    LogGone,
    LogLoading,
    LogNoAnswer,
    LogRefused,
    LogTooLarge,
    NoJobYet,
    NothingKnown,
    OtherJob,
    Overview,
    Passed,
    RunFailed,
    NoAccess,
    PullRequest,
    RunGone,
    Running,
} = composeStories(stories);

const jobs = () => page.getByTestId('workflow-job').elements();
const jobNames = () => jobs().map(job => job.querySelector('span')?.textContent);
const selectedJob = () => jobs().find(job => job.getAttribute('aria-current') === 'true');
const steps = () => page.getByTestId('workflow-step').elements();
/** Part of a text, with any space where it has one: the translations keep short words with the next one. */
const matchPart = (text: string) => new RegExp(matchText(text).source.slice(1, -1));

test('W4a: failed jobs first, the failed job selected with its steps, its failed step marked; the rest in GitHub’s order', async () => {
    await Failed.run();

    await expect.element(page.getByRole('article', { name: 'Deploy #4821' })).toBeVisible();
    expect(jobNames()).toEqual(['build', 'lint', 'deploy', 'typecheck']);
    expect(selectedJob()?.textContent).toContain('build');
    await expect.element(page.getByText(matchText('1 failed · 1 skipped · 2 passed'))).toBeVisible();
    expect(steps().map(step => [step.textContent?.includes('Run bun run build'), step.dataset.mark])).toContainEqual([
        true,
        'failed',
    ]);
    await expect.element(page.getByText('Failed step:')).toBeInTheDocument();
});

test('W66: the run’s column says what the run is at once: head, facts, actions', async () => {
    await Failed.run();

    const head = page.getByTestId('workflow-run-head');
    await expect
        .element(head.getByRole('heading', { level: 1 }))
        .toHaveTextContent('Move design tokens into the ui package');
    await expect.element(head).toHaveTextContent(/Deploy\s*#4821\s*Failed\s*took 3m 12s · 14m ago/u);
    const facts = page.getByTestId('workflow-run-facts');
    await expect
        .element(facts)
        .toHaveTextContent(/Workflow\s*Deploy\s*deploy\.yml\s*Event\s*push\s*Branch\s*main\s*Commit\s*4f1c9e2/u);
    await expect.element(page.getByRole('button', { name: 'Re-run failed jobs' })).toBeVisible();
});

test('W62, authorization: the run’s actions are there only for a user who may change its runs', async () => {
    await Failed.run();
    await expect.element(page.getByRole('group', { name: 'Run actions' })).toBeVisible();

    await NoAccess.run();
    await expect.element(page.getByTestId('workflow-run-facts')).toBeVisible();
    expect(page.getByRole('group', { name: 'Run actions' }).elements()).toHaveLength(0);
    expect(page.getByRole('button', { name: /Re-run|Cancel run/u }).elements()).toHaveLength(0);
    expect(jobNames()).toEqual(['build', 'lint', 'deploy', 'typecheck']);
});

test('the column’s buttons emit what ⌘K’s commands do', async () => {
    const rerun = vi.fn();
    const cancel = vi.fn();
    await Failed.run({ args: { ...Failed.args, onRerun: rerun } });
    await userEvent.click(page.getByRole('button', { name: 'Re-run failed jobs' }));
    expect(rerun).toHaveBeenCalledTimes(1);

    await Running.run({ args: { ...Running.args, onCancel: cancel } });
    await userEvent.click(page.getByRole('button', { name: 'Cancel run' }));
    expect(cancel).toHaveBeenCalledTimes(1);
});

test('W58: "Re-run job" in the log’s toolbar emits what ⌘K’s does, for the job showing, and gives the keys back', async () => {
    const rerunJob = vi.fn();
    await Annotated.run({ args: { ...Annotated.args, onRerunJob: rerunJob } });
    const button = page.getByRole('button', { name: 'Re-run job' });

    await userEvent.click(button);
    expect(rerunJob).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 103, name: 'build' }));
    expect(document.activeElement).not.toBe(button.element());

    await Annotated.run({ args: { ...Annotated.args, canChangeRuns: false } });
    await expect.element(page.getByTestId('workflow-annotation').first()).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Re-run job' })).not.toBeInTheDocument();
});

test('W67: a pull request’s run is titled as the pull request githq holds, which the facts link to in githq', async () => {
    await PullRequest.run();

    await expect
        .element(page.getByRole('heading', { name: 'Move design tokens into the ui package', level: 1 }))
        .toBeVisible();
    await expect
        .element(page.getByTestId('workflow-run-pull-request'))
        .toHaveAttribute('href', '/fitloop/webapp/pull/482');
});

test('⌥J/⌥K move between the jobs, stopping at the ends; a click selects', async () => {
    const selectJob = vi.fn();
    await Failed.run({ args: { ...Failed.args, onSelectJob: selectJob } });

    await userEvent.keyboard('{Alt>}k{/Alt}');
    expect(selectJob).not.toHaveBeenCalled();
    await userEvent.keyboard('{Alt>}j{/Alt}');
    expect(selectJob.mock.lastCall?.[0]).toMatchObject({ name: 'lint' });

    await userEvent.click(page.getByRole('button', { name: /typecheck/u }));
    expect(selectJob.mock.lastCall?.[0]).toMatchObject({ name: 'typecheck' });
});

test('W34: at the overview ⌥J/⌥K move the cursor on the jobs, no log; Enter and a click open a job’s log', async () => {
    const selectJob = vi.fn();
    await Overview.run({ args: { ...Overview.args, onSelectJob: selectJob } });

    await expect.element(page.getByRole('heading', { name: 'Succeeded in 3m 54s', level: 2 })).toBeVisible();
    await expect.element(page.getByText('All 7 jobs passed.')).toBeVisible();
    expect(page.getByTestId('workflow-job-log').elements()).toHaveLength(0);
    expect(selectedJob()?.textContent).toContain('build');
    expect(steps()).toHaveLength(0);

    await userEvent.keyboard('{Alt>}j{/Alt}');
    expect(selectJob).not.toHaveBeenCalled();
    await expect.poll(() => selectedJob()?.textContent).toContain('deploy');
    await userEvent.keyboard('{Enter}');
    expect(selectJob.mock.lastCall?.[0]).toMatchObject({ name: 'deploy' });

    await userEvent.click(page.getByRole('button', { name: /typecheck/u }));
    expect(selectJob.mock.lastCall?.[0]).toMatchObject({ name: 'typecheck' });
});

test('W34: the toolbar links to the workflow, still named as the run is', async () => {
    await Overview.run();

    await expect.element(page.getByRole('article', { name: 'Deploy #4825' })).toBeVisible();
    const links = page.getByRole('link', { name: 'Deploy' }).elements();
    expect(links.map(link => link.getAttribute('href'))).toEqual([
        '/fitloop/webapp/actions/workflows/deploy.yml',
        '/fitloop/webapp/actions/workflows/deploy.yml',
    ]);
});

test('in the panel the box fills it with no edges to drag; the button and ⇧Enter open it full screen', async () => {
    const arrange = vi.fn();
    await InPanel.run({ args: { ...InPanel.args, onArrange: arrange } });

    expect(page.getByRole('separator', { name: 'Resize the page' }).elements()).toHaveLength(0);
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    expect(arrange).toHaveBeenLastCalledWith('page');
    await userEvent.click(page.getByRole('button', { name: 'Open full screen' }));
    expect(arrange).toHaveBeenCalledTimes(2);

    await Failed.run();
    expect(page.getByRole('separator', { name: 'Resize the page' }).elements()).toHaveLength(2);
});

test('the job the address names shows its steps, the others none', async () => {
    await OtherJob.run();

    expect(selectedJob()?.textContent).toContain('typecheck');
    expect(steps().map(step => step.textContent)).toEqual([expect.stringContaining('Set up job')]);
});

test('W4e: the jobs and the log load in place, and Esc and O work meanwhile', async () => {
    const close = vi.fn();
    const openOnGitHub = vi.fn();
    await JobsLoading.run({ args: { ...JobsLoading.args, onClose: close, onOpenOnGitHub: openOnGitHub } });

    await expect.element(page.getByTestId('workflow-run-head')).toHaveTextContent('Failed');
    await expect.element(page.getByTestId('workflow-run-facts')).toHaveTextContent('4f1c9e2');
    await expect.element(page.getByTestId('workflow-jobs-placeholder')).toBeInTheDocument();
    await expect.element(page.getByTestId('workflow-log-placeholder')).toBeInTheDocument();
    await expect.element(page.getByTestId('workflow-log-size')).toHaveTextContent('Reading…');
    await userEvent.keyboard('o');
    expect(openOnGitHub).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{Escape}');
    expect(close).toHaveBeenCalledTimes(1);

    await LogLoading.run();
    expect(jobNames()).toContain('build');
    await expect.element(page.getByTestId('workflow-log-placeholder')).toBeInTheDocument();
});

test('with nothing known of the run, the page still stands, naming it by its id', async () => {
    await NothingKnown.run();

    await expect.element(page.getByRole('article', { name: 'Run 4821' })).toBeVisible();
    await expect.element(page.getByText('Run 4821')).toBeVisible();
    await expect.element(page.getByTestId('workflow-jobs-placeholder')).toBeInTheDocument();
});

test('W4f: an invalid workflow file says so beside the run’s head and facts, the way on is GitHub', async () => {
    const openOnGitHub = vi.fn();
    await InvalidFile.run({ args: { ...InvalidFile.args, onOpenOnGitHub: openOnGitHub } });

    await expect.element(page.getByRole('heading', { name: 'Failed before the first job' })).toBeVisible();
    await expect
        .element(page.getByText(matchPart('.github/workflows/deploy.yml, so the run never got a runner')))
        .toBeVisible();
    await expect.element(page.getByText('deploy.yml · invalid workflow file')).toBeVisible();
    expect(jobs()).toEqual([]);
    await expect.element(page.getByTestId('workflow-run-head')).toHaveTextContent('Failed');
    await expect.element(page.getByTestId('workflow-run-facts')).toHaveTextContent('4f1c9e2');
    await userEvent.click(page.getByRole('button', { name: /See the error on GitHub/u }));
    expect(openOnGitHub).toHaveBeenCalledTimes(1);
});

test('W4g: a log past retention says so, naming the failed step, with the jobs and steps still there', async () => {
    await LogGone.run();

    await expect.element(page.getByRole('heading', { name: 'This log was garbage-collected' })).toBeVisible();
    await expect.element(page.getByText(matchPart('It failed at Run bun run build.'))).toBeVisible();
    await expect.element(page.getByText(matchPart('this run is 98 days old'))).toBeVisible();
    await expect.element(page.getByText('retention 90d · run age 98d')).toBeVisible();
    expect(jobNames()).toContain('build');
    expect(steps().length).toBeGreaterThan(0);
    await expect.element(page.getByTestId('workflow-log-size')).toHaveTextContent('log deleted');
});

test('W4i: one job’s log failing says GitHub’s real status and stays in the pane; Enter tries again, no letter does', async () => {
    const retry = vi.fn();
    const selectJob = vi.fn();
    await LogFailed.run({ args: { ...LogFailed.args, onRetry: retry, onSelectJob: selectJob } });

    await expect.element(page.getByRole('heading', { name: "The log of build didn't load" })).toBeVisible();
    await expect.element(page.getByText('GET …/jobs/103/logs → 502')).toBeVisible();
    await userEvent.keyboard('r');
    expect(retry).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(retry).toHaveBeenCalledTimes(1);
    // The rest of the page goes on.
    await userEvent.keyboard('{Alt>}j{/Alt}');
    expect(selectJob).toHaveBeenCalledTimes(1);
});

test('W4i: after a job is clicked, Enter still tries again rather than pressing the job', async () => {
    const retry = vi.fn();
    await LogFailed.run({ args: { ...LogFailed.args, onRetry: retry } });

    await userEvent.click(page.getByRole('button', { name: /lint/u }));
    await userEvent.keyboard('{Enter}');
    expect(retry).toHaveBeenCalledTimes(1);
});

test('W4i with no answer says that', async () => {
    await LogNoAnswer.run();

    await expect.element(page.getByText('GET …/jobs/103/logs → no answer')).toBeVisible();
});

test('a log too big to open: Enter reads nothing again; one the app refused, Enter tries again', async () => {
    const retry = vi.fn();
    await LogTooLarge.run({ args: { ...LogTooLarge.args, onRetry: retry } });
    await expect.element(page.getByRole('heading', { name: 'The log of build is too big to open here' })).toBeVisible();
    await userEvent.keyboard('{Enter}');
    expect(retry).not.toHaveBeenCalled();

    await LogRefused.run({ args: { ...LogRefused.args, onRetry: retry } });
    await expect.element(page.getByText(/githq refused this log/u)).toBeVisible();
    await userEvent.keyboard('{Enter}');
    expect(retry).toHaveBeenCalledTimes(1);
});

test('W4j: a running job says so with the way to GitHub, steps showing their status, and the run’s state follows', async () => {
    await Running.run();

    await expect.element(page.getByRole('heading', { name: 'build is still running' })).toBeVisible();
    await expect.element(page.getByText(/^status: in_progress · 14m 00s$/u)).toBeVisible();
    await expect.element(page.getByRole('button', { name: /Watch on GitHub/u })).toBeVisible();
    await expect.element(page.getByTestId('workflow-log-size')).toHaveTextContent('still running');
    await expect.element(page.getByTestId('workflow-run-head')).toHaveTextContent(/Running\s*for 14m 00s/u);
    expect(steps().map(step => step.dataset.mark)).toEqual(['passed', 'running']);
    expect(jobNames()).toEqual(['build', 'deploy', 'lint']);
    // Waiting, as the head counts it, whatever GitHub's status for that is.
    const deploy = jobs().find(job => job.textContent?.includes('deploy'));
    expect(deploy?.textContent).toContain('waiting');
    expect(deploy?.textContent).not.toContain('queued');
    await expect.element(page.getByText(matchPart('1 running · 1 waiting · 1 passed'))).toBeVisible();
});

test('a passed run’s job works too: selected, its log there, no error', async () => {
    await Passed.run();

    expect(selectedJob()?.textContent).toContain('lint');
    await expect.element(page.getByTestId('workflow-run-head')).toHaveTextContent('Succeeded');
    await expect.element(page.getByText('All good')).toBeVisible();
});

test('a skipped job says it never started, not that its log is gone', async () => {
    await JobSkipped.run();

    await expect.element(page.getByRole('heading', { name: 'deploy never started' })).toBeVisible();
    await expect.element(page.getByText('conclusion: skipped')).toBeVisible();
    await expect.element(page.getByTestId('workflow-log-size')).toHaveTextContent('skipped');
});

test('a job cancelled before starting says it never started, with its real conclusion, and no way to mistake it for a log gone', async () => {
    await JobCancelled.run();

    await expect.element(page.getByRole('heading', { name: 'test (macos) never started' })).toBeVisible();
    await expect.element(page.getByText('conclusion: cancelled')).toBeVisible();
    await expect.element(page.getByTestId('workflow-log-size')).toHaveTextContent('cancelled');
    await expect.element(page.getByRole('heading', { name: 'This log was garbage-collected' })).not.toBeInTheDocument();
});

test('a run GitHub won’t show says so, with a way to GitHub', async () => {
    const openOnGitHub = vi.fn();
    await RunGone.run({ args: { ...RunGone.args, onOpenOnGitHub: openOnGitHub } });

    await expect.element(page.getByRole('heading', { name: 'GitHub shows no such run' })).toBeVisible();
    await userEvent.keyboard('o');
    expect(openOnGitHub).toHaveBeenCalledTimes(1);
});

test('a read of the run or its jobs that failed says GitHub’s status; Enter asks again', async () => {
    const retry = vi.fn();
    await RunFailed.run({ args: { ...RunFailed.args, onRetry: retry } });
    await expect.element(page.getByText('GET …/runs/4821 → 500')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    expect(retry).toHaveBeenCalledTimes(1);

    await JobsFailed.run();
    await expect.element(page.getByRole('heading', { name: "This run's jobs didn't load" })).toBeVisible();
    await expect.element(page.getByText('GET …/runs/4821/jobs → 503')).toBeVisible();
});

test('a run not started yet says it waits for a runner', async () => {
    await NoJobYet.run();

    await expect.element(page.getByRole('heading', { name: 'No job has started yet' })).toBeVisible();
});

test('the toolbar’s GitHub link opens the selected job in a new tab, the run with no job selected', async () => {
    await Failed.run();

    const link = page.getByRole('link', { name: 'Open on GitHub' }).element();
    expect(link.getAttribute('href')).toBe('https://github.com/fitloop/webapp/actions/runs/4821/job/103');
    expect(link.getAttribute('target')).toBe('_blank');

    await OtherJob.run();
    expect(page.getByRole('link', { name: 'Open on GitHub' }).element().getAttribute('href')).toBe(
        'https://github.com/fitloop/webapp/actions/runs/4821/job/104',
    );

    await InvalidFile.run();
    expect(page.getByRole('link', { name: 'Open on GitHub' }).element().getAttribute('href')).toBe(
        'https://github.com/fitloop/webapp/actions/runs/4821',
    );
});
