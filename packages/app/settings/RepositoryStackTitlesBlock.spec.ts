import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { StackTitleConvention } from '@/store/stacks/StackTitleConvention.js';

import * as stories from './RepositoryStackTitlesBlock.stories.js';

const { SameAsSettings, Own, Phone } = composeStories(stories);

const GLOBAL: StackTitleConvention = { enabled: true, separators: [':', '–'] };

test("T37: following Settings says what that names stacks by; its own starts from a copy of Settings' convention", async () => {
    const onChange = vi.fn<(value: StackTitleConvention | undefined) => void>();
    await SameAsSettings.run({ args: { ...SameAsSettings.args, global: GLOBAL, onChange } });

    await expect.element(page.getByText(/names\sstacks\sfrom\stitle\sprefixes\sbefore\s:\sor\s–/u)).toBeVisible();
    await expect.element(page.getByRole('switch')).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: /^For\sthis\srepository/u }));
    await userEvent.click(page.getByRole('menuitemradio', { name: "This repository's own" }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(GLOBAL);
    await expect.element(page.getByText('only acme-corp/billing')).toBeVisible();
    await expect.element(page.getByRole('switch', { name: 'Use title prefixes as stack names' })).toBeChecked();
});

test('T38: editing its own hands up the new convention; Same as in Settings drops it', async () => {
    const onChange = vi.fn<(value: StackTitleConvention | undefined) => void>();
    await Own.run({ args: { ...Own.args, onChange } });

    await userEvent.click(page.getByRole('switch', { name: 'Use title prefixes as stack names' }));
    const off: StackTitleConvention = { enabled: false, separators: [':', '—', '–'] };
    expect(onChange).toHaveBeenLastCalledWith(off);

    await userEvent.click(page.getByRole('button', { name: /^For\sthis\srepository/u }));
    await userEvent.click(page.getByRole('menuitemradio', { name: 'Same as in Settings' }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(onChange).toHaveBeenCalledTimes(2);
    await expect.element(page.getByRole('switch')).not.toBeInTheDocument();
});

test('MB279: on a phone the choices are rows; its own opens its block below them, Same as in Settings drops it', async () => {
    await page.viewport(390, 844);
    const onChange = vi.fn<(value: StackTitleConvention | undefined) => void>();
    await Phone.run({ args: { ...Phone.args, global: GLOBAL, onChange } });

    await userEvent.click(page.getByRole('radio', { name: "This repository's own" }));
    expect(onChange).toHaveBeenLastCalledWith(GLOBAL);
    await expect.element(page.getByRole('switch', { name: 'Use title prefixes as stack names' })).toBeVisible();

    await userEvent.click(page.getByRole('radio', { name: 'Same as in Settings' }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    await expect.element(page.getByRole('switch')).not.toBeInTheDocument();
});
