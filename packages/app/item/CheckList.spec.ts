import { assert } from '@nzyme/utils/assert.js';
import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './CheckList.stories.js';

const { Failing, FailingRerunnable } = composeStories(stories);

test('W64: failing (Required where it applies), running, each passed check its own row, then the skipped fold', async () => {
    await Failing.run();
    await expect.element(page.getByText('Vercel', { exact: true })).toBeVisible();

    expect(getRowTexts()).toEqual([
        'ci / test (node 20)Requiredfailed after 2m 14s',
        'ci / e2e (chromium)failed after 6m 02s',
        expect.stringMatching(/^Vercel/),
        expect.stringMatching(/^ci \/ e2e \(webkit\)running for/),
        'ci / lintpassed in 45s',
        'ci / typecheckpassed in 45s',
        'ci / buildpassed in 45s',
        'ci / test (node 22)passed in 45s',
        'CodeQLpassed in 1m 20s',
        expect.stringMatching(/^Codecov/),
        '3 skippeddeploy / production, release / publish, notify / slack',
    ]);
});

test('W64: each row is a link — an Actions check to its run in the app when tracked, on GitHub otherwise; one from outside Actions always leaves, marked ↗', async () => {
    await FailingRerunnable.run();
    const inApp = page.getByRole('link', { name: 'ci / e2e (chromium)' });
    await expect.element(inApp).toHaveAttribute('href', '/acme/web/actions/runs/1');
    await expect.element(inApp).not.toHaveAttribute('target');
    expect(inApp.element().querySelector('svg')).toBeNull();
    const vercel = page.getByRole('link', { name: 'Vercel' });
    await expect.element(vercel).toHaveAttribute('href', 'https://vercel.com/acme/web/deployments/1');
    await expect.element(vercel).toHaveAttribute('target', '_blank');
    expect(vercel.element().querySelector('svg')).not.toBeNull();
    // No separate "Log" link any more.
    expect(page.getByRole('link', { name: /^Log/ }).elements()).toHaveLength(0);

    await Failing.run();
    const onGitHub = page.getByRole('link', { name: 'ci / e2e (chromium)' });
    await expect.element(onGitHub).toHaveAttribute('href', 'https://github.com/acme/web/actions/runs/1#e2e (chromium)');
    await expect.element(onGitHub).toHaveAttribute('target', '_blank');
    expect(onGitHub.element().querySelector('svg')).not.toBeNull();
});

test('W64: the link covers the row — a click on how it ran opens it — and its name underlines while hovered', async () => {
    await FailingRerunnable.run();
    const row = page.getByRole('listitem').filter({ hasText: 'e2e (chromium)' });
    const link = row.getByRole('link');
    const name = link.getByText('ci / e2e (chromium)');
    await userEvent.unhover(row);
    await expect.poll(() => getComputedStyle(name.element()).textDecorationLine).toBe('none');
    // Over how it ran, which the link's hit area covers.
    await userEvent.hover(row, { position: { x: 300, y: 13 } });
    await expect.poll(() => getComputedStyle(name.element()).textDecorationLine).toBe('underline');

    const opened = vi.fn((event: Event) => event.preventDefault());
    link.element().addEventListener('click', opened);
    await userEvent.click(row, { position: { x: 300, y: 13 } });
    expect(opened).toHaveBeenCalledOnce();
});

test('W64: without write access no check offers "Re-run job"; with it, each failing Actions job does, a status never', async () => {
    await Failing.run();
    await expect.element(page.getByText('Vercel', { exact: true })).toBeVisible();
    expect(page.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(0);

    await FailingRerunnable.run();
    await expect.element(page.getByRole('button', { name: 'Re-run job' }).first()).toBeInTheDocument();
    // The two failing `ci` jobs; not the running one, those that passed, nor Vercel's status.
    expect(page.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(2);
    const vercel = page.getByRole('listitem').filter({ hasText: 'Vercel' });
    expect(vercel.getByRole('button', { name: 'Re-run job' }).elements()).toHaveLength(0);
});

test('W64: "Re-run job" reports the check of its row, and opens nothing', async () => {
    const rerun = vi.fn();
    await FailingRerunnable.run({ args: { ...FailingRerunnable.args, onRerun: rerun } });

    const row = page.getByRole('listitem').filter({ hasText: 'e2e (chromium)' });
    const opened = vi.fn((event: Event) => event.preventDefault());
    row.getByRole('link').element().addEventListener('click', opened);
    await userEvent.click(row.getByRole('button', { name: 'Re-run job' }));

    expect(rerun).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 'ci/e2e (chromium)', jobId: 1 }));
    expect(opened).not.toHaveBeenCalled();
});

test("W64: the button sits at the row's far right end, shows on the hovered or focused row only, and keeps the row its height", async () => {
    await Failing.run();
    const height = getRowHeight();

    await FailingRerunnable.run();
    expect(getRowHeight()).toBe(height);
    const row = page.getByRole('listitem').filter({ hasText: 'e2e (chromium)' });
    const button = row.getByRole('button', { name: 'Re-run job' });
    expect(row.element().getBoundingClientRect().right - button.element().getBoundingClientRect().right).toBeLessThan(
        2,
    );
    // The pointer may rest on the row from an earlier test.
    await userEvent.unhover(row);
    await expect.poll(() => getComputedStyle(button.element()).opacity).toBe('0');

    await userEvent.hover(row);
    await expect.poll(() => getComputedStyle(button.element()).opacity).toBe('1');

    await userEvent.unhover(row);
    await expect.poll(() => getComputedStyle(button.element()).opacity).toBe('0');
    const link = row.getByRole('link').element();
    assert(link instanceof HTMLElement);
    link.focus();
    await expect.poll(() => getComputedStyle(button.element()).opacity).toBe('1');
});

test('CH87: the skipped fold opens and closes by a click anywhere on its row, and by the keyboard', async () => {
    await Failing.run();
    const fold = page.getByRole('button', { name: /3 skipped/ });
    await expect.element(fold).toHaveAttribute('aria-expanded', 'false');
    expect(page.getByText('notify / slack', { exact: true }).elements()).toHaveLength(0);

    await userEvent.click(fold.getByText(/deploy \/ production/));
    await expect.element(fold).toHaveAttribute('aria-expanded', 'true');
    await expect.element(page.getByText('notify / slack', { exact: true })).toBeVisible();
    // Open, its names leave the fold's row and each skipped check is a row under it.
    await expect.element(fold).toHaveTextContent(/^3 skipped$/);
    expect(getRowTexts().slice(-3)).toEqual([
        'deploy / productionskipped',
        'release / publishskipped',
        'notify / slackskipped',
    ]);

    await userEvent.click(fold, { position: { x: 400, y: 10 } });
    await expect.element(fold).toHaveAttribute('aria-expanded', 'false');

    fold.element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(fold).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard(' ');
    await expect.element(fold).toHaveAttribute('aria-expanded', 'false');
});

/** The height of the row of the failing `e2e (chromium)` check. */
function getRowHeight() {
    return page.getByRole('listitem').filter({ hasText: 'e2e (chromium)' }).element().getBoundingClientRect().height;
}

/** Each row's text, top to bottom: the checks' and the fold's, the skipped ones' when open. */
function getRowTexts() {
    return (
        [...document.querySelectorAll('li')]
            .filter(row => row.checkVisibility())
            // With the no-break spaces of the translations as plain ones.
            .map(row => (row.querySelector(':scope > button') ?? row).textContent.trim().replace(/\s/gu, ' '))
    );
}
