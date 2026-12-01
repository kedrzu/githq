import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './WorkflowRunActions.stories.js';

const { Failed, NoAccess, Passed, Running } = composeStories(stories);

/** The buttons' names, spaced plainly: the translations keep short words with the next one by a no-break space. */
const buttons = () =>
    page
        .getByRole('button')
        .elements()
        .map(button => (button.getAttribute('aria-label') ?? button.textContent ?? '').trim().replaceAll(/\s+/gu, ' '));

test('W59: with failed jobs, the split button re-runs them; its menu re-runs them or all the jobs', async () => {
    const rerun = vi.fn();
    const rerunAll = vi.fn();
    await Failed.run({ args: { ...Failed.args, onRerun: rerun, onRerunAll: rerunAll } });

    expect(buttons()).toEqual(['Re-run failed jobs', 'More ways to re-run']);
    await userEvent.click(page.getByRole('button', { name: 'Re-run failed jobs' }));
    expect(rerun).toHaveBeenCalledTimes(1);

    await userEvent.click(page.getByRole('button', { name: 'More ways to re-run' }));
    await userEvent.click(page.getByRole('menuitem', { name: 'Re-run all jobs' }));
    expect(rerunAll).toHaveBeenCalledTimes(1);
    expect(rerun).toHaveBeenCalledTimes(1);
});

test('W61: finished with nothing failed, “Re-run all jobs” alone', async () => {
    const rerunAll = vi.fn();
    await Passed.run({ args: { ...Passed.args, onRerunAll: rerunAll } });

    expect(buttons()).toEqual(['Re-run all jobs']);
    await userEvent.click(page.getByRole('button', { name: 'Re-run all jobs' }));
    expect(rerunAll).toHaveBeenCalledTimes(1);
});

test('W60: while the run goes, “Cancel run” alone', async () => {
    const cancel = vi.fn();
    await Running.run({ args: { ...Running.args, onCancel: cancel } });

    expect(buttons()).toEqual(['Cancel run']);
    await userEvent.click(page.getByRole('button', { name: 'Cancel run' }));
    expect(cancel).toHaveBeenCalledTimes(1);
});

test('W62: without write access, no actions, finished or going', async () => {
    await NoAccess.run();
    expect(page.getByRole('group', { name: 'Run actions' }).elements()).toHaveLength(0);

    await NoAccess.run({ args: { ...NoAccess.args, finished: false } });
    expect(page.getByRole('group', { name: 'Run actions' }).elements()).toHaveLength(0);
});
