import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './PhoneCommandLine.stories.js';

const { ListChanged, ListSelecting } = composeStories(stories);

test('mobile D28: while the list is selecting several, the chip says how many in place of the part', async () => {
    await ListSelecting.run();

    const line = page.getByRole('button', { name: /Do or find/u });
    await expect.element(line).toHaveTextContent(/^3 selected\s*Do or find…$/u);
});

test('mobile D49: on a list showing a view changed on this device, the chip carries the part, its count and its dot', async () => {
    await ListChanged.run();

    const line = page.getByRole('button', { name: /Do or find/u });
    await expect.element(line).toHaveTextContent(/^Current sprint\s*34\s*Do or find…$/u);
    await expect.element(line.getByRole('img')).toHaveAccessibleName(/^changed on\sthis\sdevice$/u);
});
