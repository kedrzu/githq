import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './CommentEditor.stories.js';

const { Uploading } = composeStories(stories);

test('while a file uploads, Update comment saves nothing, by click or ⌘↵', async () => {
    await Uploading.run();
    const { onSave } = Uploading.args;

    const update = page.getByRole('button', { name: 'Update comment' });
    await expect.element(update).toHaveAttribute('aria-disabled', 'true');
    // Playwright won't press a button announced as unavailable; a click still reaches it.
    update.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await userEvent.click(page.getByRole('textbox', { name: 'Edit comment' }));
    await userEvent.keyboard('{ControlOrMeta>}{Enter}{/ControlOrMeta}');

    expect(onSave).not.toHaveBeenCalled();
});
