import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './PhoneCommandLine.stories.js';

const { List, ListSelecting } = composeStories(stories);

test('mobile D55: on a list the line names no part, only "Do or find…"', async () => {
    await List.run();

    const line = page.getByRole('button', { name: /Do or find/u });
    await expect.element(line).toHaveTextContent(/^Do or find…$/u);
});

test('mobile D28: while the list is selecting several, a chip says how many', async () => {
    await ListSelecting.run();

    const line = page.getByRole('button', { name: /Do or find/u });
    await expect.element(line).toHaveTextContent(/^3 selected\s*Do or find…$/u);
});
