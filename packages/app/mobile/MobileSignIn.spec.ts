import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import * as stories from './MobileSignIn.stories.js';

const { SignIn } = composeStories(stories);

test('the token sign-in is one link away, keeping where to go; the data stays on this iPhone', async () => {
    await SignIn.run();

    await expect
        .element(page.getByRole('link', { name: 'Sign in with a token' }))
        .toHaveAttribute('href', '/auth/token?next=/pulls');
    await expect.element(page.getByText('On this iPhone, and nowhere else.', { exact: false })).toBeVisible();
});
