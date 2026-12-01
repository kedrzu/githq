import { assert } from '@nzyme/utils/assert.js';
import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './CheckList.stories.js';

const { Failing, FailingRerunnable } = composeStories(stories);

test('W64: without write access no check offers "Re-run job"; with it, each failing Actions job does, a status never', async () => {
    await Failing.run();
    await expect.element(page.getByText('Vercel', { exact: true })).toBeVisible();
    expect(page.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(0);

    await FailingRerunnable.run();
    const rows = page.getByRole('listitem');
    await expect.element(page.getByRole('button', { name: 'Re-run job' }).first()).toBeInTheDocument();
    // The two failing `ci` jobs; not the running one, the folded passed row, nor Vercel's status.
    expect(page.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(2);
    const vercel = rows.filter({ hasText: 'Vercel' });
    expect(vercel.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(0);
});

test('W64: "Re-run job" reports the check of its row', async () => {
    const rerun = vi.fn();
    await FailingRerunnable.run({ args: { ...FailingRerunnable.args, onRerun: rerun } });

    const row = page.getByRole('listitem').filter({ hasText: 'e2e (chromium)' });
    await userEvent.click(row.getByRole('button', { name: 'Re-run job' }));

    expect(rerun).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 'ci/e2e (chromium)', jobId: 1 }));
});

test('W64: the button shows on the hovered or focused row only, and keeps the row its height', async () => {
    await Failing.run();
    const height = getRowHeight();

    await FailingRerunnable.run();
    expect(getRowHeight()).toBe(height);
    const row = page.getByRole('listitem').filter({ hasText: 'e2e (chromium)' });
    const button = row.getByRole('button', { name: 'Re-run job' });
    // The pointer may rest on the row from an earlier test.
    await userEvent.unhover(row);
    await expect.poll(() => getComputedStyle(button.element()).opacity).toBe('0');

    await userEvent.hover(row);
    await expect.poll(() => getComputedStyle(button.element()).opacity).toBe('1');

    await userEvent.unhover(row);
    const element = button.element();
    assert(element instanceof HTMLElement);
    element.focus();
    await expect.poll(() => getComputedStyle(button.element()).opacity).toBe('1');
});

/** The height of the row of the failing `e2e (chromium)` check. */
function getRowHeight() {
    return page.getByRole('listitem').filter({ hasText: 'e2e (chromium)' }).element().getBoundingClientRect().height;
}
