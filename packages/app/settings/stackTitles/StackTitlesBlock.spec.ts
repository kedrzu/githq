import { composeStories } from '@storybook/vue3';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { StackTitleConvention } from '@/store/stacks/StackTitleConvention.js';

import * as stories from './StackTitlesBlock.stories.js';

const { Default, Off, RejectedAdd, CustomSeparators } = composeStories(stories);

test('a separator added in its field names the stack in the preview at once, and is the convention handed up', async () => {
    const onUpdate = vi.fn<(value: StackTitleConvention) => void>();
    await Default.run({ args: { ...Default.args, 'onUpdate:modelValue': onUpdate } });

    await retype('Pull request 1', 'Billing: Retry failed charges');
    await retype('Pull request 2', 'Billing: Email the receipt');
    // No colon among the separators yet: the titles stay whole.
    await expect.element(preview().getByText('Billing: Email the receipt', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add separator' }).click();
    await userEvent.keyboard(':{Enter}');

    const expected: StackTitleConvention = { enabled: true, separators: ['—', '–', ':'] };
    expect(onUpdate).toHaveBeenLastCalledWith(expected);
    await expect.element(preview().getByText('Billing', { exact: true })).toBeVisible();
    await expect.element(preview().getByText('Retry failed charges', { exact: true })).toBeVisible();
    await expect.element(preview().getByText('Email the receipt', { exact: true })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Add separator' })).toHaveFocus();
});

test('removing a separator the titles use leaves them whole, and the stack takes the first one', async () => {
    await Default.run();
    await expect.element(preview().getByText('Store edits locally', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Remove em dash' }).click();

    await expect.element(preview().getByText('Offline queue — Replay on reconnect', { exact: true })).toBeVisible();
    expect(preview().getByText('Offline queue — Store edits locally', { exact: true }).elements()).toHaveLength(2);
});

test('a separator of spaces alone, or one already listed, is refused with its reason, and the field stays open', async () => {
    const onUpdate = vi.fn();
    await RejectedAdd.run({ args: { ...RejectedAdd.args, 'onUpdate:modelValue': onUpdate } });

    const field = page.getByRole('textbox', { name: 'New separator' });
    await expect.element(field).toHaveAttribute('aria-invalid', 'true');
    await expect
        .element(page.getByRole('alert'))
        .toHaveTextContent('Only spaces. A separator needs a character besides spaces.');

    await userEvent.clear(field);
    await userEvent.type(field, '—{Enter}');

    await expect.element(page.getByRole('alert')).toHaveTextContent('This one is already in the list.');
    await expect.element(field).toBeVisible();
    expect(onUpdate).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');
    await expect.element(field).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Add separator' })).toHaveFocus();
});

test('the last separator cannot be removed: its × says to turn the switch off instead', async () => {
    const onUpdate = vi.fn();
    await RejectedAdd.run({ args: { ...RejectedAdd.args, 'onUpdate:modelValue': onUpdate } });

    const remove = page.getByRole('button', { name: 'Keep at least one separator' });
    await expect.element(remove).toHaveAttribute('aria-disabled', 'true');
    // Announced unavailable, still focusable: a click lands and does nothing.
    await remove.click({ force: true });

    expect(onUpdate).not.toHaveBeenCalled();
    await expect.element(page.getByText('em dash', { exact: true })).toBeVisible();
});

test('Restore shows only while the list differs from the defaults, and brings them back', async () => {
    await Default.run();
    await expect.element(page.getByRole('button', { name: 'Restore — and –' })).not.toBeInTheDocument();

    await CustomSeparators.run();
    await page.getByRole('button', { name: 'Restore — and –' }).click();

    await expect.element(page.getByText('em dash', { exact: true })).toBeVisible();
    await expect.element(page.getByText('en dash', { exact: true })).toBeVisible();
    await expect.element(page.getByText('colon', { exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Restore — and –' })).not.toBeInTheDocument();
});

test('off, only the separators are out of reach; the preview shows full titles, the stack named by the first', async () => {
    await Off.run();

    await expect.element(page.getByRole('switch', { name: 'Use title prefixes as stack names' })).not.toBeChecked();
    // Inert content is out of the accessibility tree, so it is found by its text.
    expect(page.getByText('em dash', { exact: true }).element().closest('[inert]')).not.toBeNull();
    expect(page.getByRole('switch').element().closest('[inert]')).toBeNull();
    expect(page.getByRole('textbox', { name: 'Pull request 1' }).element().closest('[inert]')).toBeNull();

    expect(preview().getByText('Offline queue — Store edits locally', { exact: true }).elements()).toHaveLength(2);
    await expect.element(preview().getByText('Offline queue — Replay on reconnect', { exact: true })).toBeVisible();
    await expect.element(preview().getByText('Offline queue', { exact: true })).not.toBeInTheDocument();
});

function preview() {
    return page.getByRole('region', { name: 'Preview' });
}

async function retype(label: string, title: string) {
    const field = page.getByRole('textbox', { name: label });
    await userEvent.clear(field);
    await userEvent.type(field, title);
}
