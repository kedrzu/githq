import { composeStories } from '@storybook/vue3';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import * as stories from './TokenSignIn.stories.js';

const { Refused, SignInWithToken } = composeStories(stories);

test('Sign in sends the pasted token without the spaces around it; an empty field sends nothing', async () => {
    const { onSignIn } = SignInWithToken.args;
    await SignInWithToken.run();
    const submit = page.getByRole('button', { name: 'Sign in', exact: true });

    await userEvent.click(submit);
    expect(onSignIn).not.toHaveBeenCalled();

    await userEvent.type(page.getByRole('textbox', { name: 'Token' }), '  ghp_token  ');
    await userEvent.click(submit);
    expect(onSignIn).toHaveBeenCalledWith('ghp_token');
});

test('a refused token turns the field red with why, until the token is edited', async () => {
    await Refused.run();
    const field = page.getByRole('textbox', { name: 'Token' });

    await expect.element(field).toHaveAttribute('aria-invalid', 'true');
    await expect.element(field).toHaveAccessibleDescription("GitHub didn't accept this token.");

    await userEvent.type(field, 'x');
    await expect.element(field).not.toHaveAttribute('aria-invalid');
    await expect.element(page.getByText("GitHub didn't accept this token.")).not.toBeInTheDocument();
});
