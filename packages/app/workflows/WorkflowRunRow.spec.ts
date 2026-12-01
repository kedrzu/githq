import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './WorkflowRunRow.stories.js';

const { Failed, FailedWithAction, PassedWithAction, RunningSelectedWithAction } = composeStories(stories);

test('W63: without write access a row offers no action; with it, a failed run offers "Re-run failed jobs"', async () => {
    await Failed.run();
    await expect.element(page.getByRole('button', { name: /^Move design tokens/u })).toBeVisible();
    expect(page.getByRole('button', { name: 'Re-run failed jobs' }).elements()).toHaveLength(0);

    await FailedWithAction.run();
    await expect.element(page.getByRole('button', { name: 'Re-run failed jobs' })).toBeInTheDocument();
});

test('W63: the action re-runs the failed jobs of that run and does not open it', async () => {
    const open = vi.fn();
    const rerun = vi.fn();
    const rerunAll = vi.fn();
    await FailedWithAction.run({
        args: { ...FailedWithAction.args, onOpen: open, onRerun: rerun, onRerunAll: rerunAll },
    });

    await userEvent.click(page.getByRole('button', { name: 'Re-run failed jobs' }));

    expect(rerun).toHaveBeenCalledTimes(1);
    expect(rerunAll).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
});

test('W63: a run that goes is cancelled from its row, one that passed has all its jobs re-run', async () => {
    const cancel = vi.fn();
    await RunningSelectedWithAction.run({ args: { ...RunningSelectedWithAction.args, onCancel: cancel } });
    await userEvent.click(page.getByRole('button', { name: 'Cancel run' }));
    expect(cancel).toHaveBeenCalledTimes(1);

    const rerunAll = vi.fn();
    const rerun = vi.fn();
    await PassedWithAction.run({ args: { ...PassedWithAction.args, onRerunAll: rerunAll, onRerun: rerun } });
    await userEvent.click(page.getByRole('button', { name: 'Re-run all jobs' }));
    expect(rerunAll).toHaveBeenCalledTimes(1);
    expect(rerun).not.toHaveBeenCalled();
});

test('W63: the action shows on the hovered row and the selected one only, and keeps the row its height', async () => {
    await Failed.run();
    const height = getRowHeight();

    await FailedWithAction.run();
    expect(getRowHeight()).toBe(height);
    const action = page.getByRole('button', { name: 'Re-run failed jobs' });
    const row = page.getByRole('button', { name: /^Move design tokens/u });
    // The pointer may rest on the row from an earlier test.
    await userEvent.unhover(row);
    await expect.poll(() => getComputedStyle(action.element()).opacity).toBe('0');

    await userEvent.hover(row);
    await expect.poll(() => getComputedStyle(action.element()).opacity).toBe('1');

    await RunningSelectedWithAction.run();
    expect(getComputedStyle(page.getByRole('button', { name: 'Cancel run' }).element()).opacity).toBe('1');
});

test('W63: Tab reaches the row, Enter opens it, and the next Tab reaches its action, seen while focused', async () => {
    const open = vi.fn();
    await FailedWithAction.run({ args: { ...FailedWithAction.args, onOpen: open } });

    await userEvent.tab();
    const row = page.getByRole('button', { name: /^Move design tokens into the ui package #\d+$/u });
    await expect.element(row).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(1);

    await userEvent.tab();
    const action = page.getByRole('button', { name: 'Re-run failed jobs' });
    await expect.element(action).toHaveFocus();
    expect(getComputedStyle(action.element()).opacity).toBe('1');
});

/** The height of the row shown. */
function getRowHeight() {
    const row = page
        .getByRole('button', { name: /^Move design tokens/u })
        .element()
        .closest('[data-tone]');
    return row?.getBoundingClientRect().height;
}
